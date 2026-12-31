import { createHash } from 'node:crypto'

export const LOOP_RECOVERY_PROMPT =
  'Roxy interrupted the last model response because it was repeating itself. Continue the original task from the completed tool results. Take a different next step, or report the result or blocker. Do not repeat completed actions or prose.'

export class AgentLoopError extends Error {
  constructor() {
    super('The agent kept repeating itself after a retry. Completed work was kept.')
  }
}

const MAX_TOOL_PERIOD = 3
const TOOL_HISTORY_SIZE = 8

interface Call {
  name: string
  args: string
}

export function loopFingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function callKey(call: Call): string {
  let args = call.args.trim() || '{}'
  try {
    args = JSON.stringify(JSON.parse(args), (_key, value: unknown) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : value
    )
  } catch {
    // Keep malformed arguments distinct, but still recognize a repeated invalid call.
  }
  return loopFingerprint(JSON.stringify([call.name, args]))
}

// Test a bounded suffix, not equal SSE chunks: providers can split a single
// word anywhere. Require both sustained repetition and enough actual prose.
const TEXT_CHECK_INTERVAL = 64
const MAX_TEXT_PERIOD = 768

class RepeatedText {
  private tail = ''
  private unchecked = 0

  push(delta: string): boolean {
    for (let offset = 0; offset < delta.length; ) {
      const end = Math.min(delta.length, offset + TEXT_CHECK_INTERVAL - this.unchecked)
      this.tail = (this.tail + delta.slice(offset, end)).slice(-4 * MAX_TEXT_PERIOD)
      this.unchecked += end - offset
      offset = end
      if (this.unchecked !== TEXT_CHECK_INTERVAL) continue
      this.unchecked = 0
      if (this.repeats()) return true
    }
    return false
  }

  repeats(): boolean {
    if (this.tail.length < 240) return false
    const anchor = this.tail.slice(-16)
    const end = this.tail.length - anchor.length
    for (let at = this.tail.lastIndexOf(anchor, end - 1); at >= 0; ) {
      const period = end - at
      if (period > MAX_TEXT_PERIOD || period * 4 > this.tail.length) break
      const unit = this.tail.slice(-period)
      if (
        /\p{L}/u.test(unit) &&
        this.tail.endsWith(unit.repeat(Math.max(4, Math.ceil(240 / period))))
      )
        return true
      if (at === 0) break
      at = this.tail.lastIndexOf(anchor, at - 1)
    }
    return false
  }
}

type EmitDelta = (delta: string) => void

/** One guard per agent turn, shared by its model steps but not by delegates. */
export class AgentLoopGuard {
  private readonly history: { calls: string; results: string }[] = []
  private retried = false

  repeatsTools(calls: Call[]): boolean {
    if (!calls.length) return false
    const keys = calls.map(callKey)
    const batch = loopFingerprint(JSON.stringify(keys))
    // Status queries may legitimately return the same state while a job runs.
    // Give standalone polls more room before classifying them as stalled.
    const polling = calls.every(({ name }) => name === 'bash_output' || /(?:^|_)status$/.test(name))
    for (let period = 1; period <= MAX_TOOL_PERIOD; period++) {
      if (polling && period > 1) break
      const count = polling ? TOOL_HISTORY_SIZE : 2 * period
      const recent = this.history.slice(-count)
      if (
        recent.length === count &&
        recent[0].calls === batch &&
        recent.slice(period).every((step, i) => {
          const other = recent[i % period]
          return step.calls === other.calls && step.results === other.results
        })
      )
        return true
    }
    // A provider can also put the loop inside one response. Check it before
    // any tools in that response start, even if it ended with a different call.
    const counts = new Map<string, number>()
    for (const key of keys) {
      const count = (counts.get(key) ?? 0) + 1
      if (count === 4) return true
      counts.set(key, count)
    }
    return false
  }

  rememberTools(calls: Call[], results: string[]): void {
    this.history.push({
      calls: loopFingerprint(JSON.stringify(calls.map(callKey))),
      results: loopFingerprint(JSON.stringify(results))
    })
    if (this.history.length > TOOL_HISTORY_SIZE) this.history.shift()
  }

  async run<T>(opts: {
    signal: AbortSignal
    onText: EmitDelta
    onReasoning: EmitDelta
    onRetry?: () => void
    generate: (
      signal: AbortSignal,
      onText: EmitDelta,
      onReasoning: EmitDelta,
      recovering: boolean
    ) => Promise<T>
    repeats?: (result: T) => boolean
  }): Promise<T> {
    for (let recovering = false; ; recovering = true) {
      opts.signal.throwIfAborted()
      const controller = new AbortController()
      const signal = AbortSignal.any([opts.signal, controller.signal])
      let pending = ''
      let emit: EmitDelta | undefined
      const flush = (): void => {
        if (pending) emit?.(pending)
        pending = ''
      }
      const watch =
        (detector: RepeatedText, output: EmitDelta): EmitDelta =>
        (delta) => {
          if (signal.aborted) return
          if (detector.push(delta)) {
            controller.abort(new AgentLoopError())
            throw controller.signal.reason
          }
          if (emit !== output) flush()
          emit = output
          pending += delta
          // Keep short preambles and the newest text tentative without buffering
          // an entire normal reply or needing to rewind the UI or spoken audio.
          const keep = 384
          if (pending.length > keep) {
            emit(pending.slice(0, -keep))
            pending = pending.slice(-keep)
          }
        }
      const text = new RepeatedText()
      const reasoning = new RepeatedText()
      try {
        const result = await opts.generate(
          signal,
          watch(text, opts.onText),
          watch(reasoning, opts.onReasoning),
          recovering
        )
        if (
          controller.signal.aborted ||
          (!opts.signal.aborted &&
            (text.repeats() || reasoning.repeats() || opts.repeats?.(result)))
        )
          throw new AgentLoopError()
        flush()
        opts.signal.throwIfAborted()
        return result
      } catch (error) {
        if (!controller.signal.aborted && !(error instanceof AgentLoopError)) flush()
        opts.signal.throwIfAborted()
        if (!controller.signal.aborted && !(error instanceof AgentLoopError)) throw error
        if (this.retried) throw new AgentLoopError()
        this.retried = true
        opts.onRetry?.()
        opts.onReasoning('\nRoxy detected a loop and is retrying the model call once.\n')
      }
    }
  }
}
