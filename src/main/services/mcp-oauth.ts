import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import {
  auth,
  extractWWWAuthenticateParams,
  type OAuthClientProvider
} from '@modelcontextprotocol/sdk/client/auth.js'
import type { McpRemoteConfig } from '../../shared/mcp'

interface SavedLogin {
  url: string
  redirectUrl: string
  client?: Awaited<ReturnType<OAuthClientProvider['clientInformation']>>
  tokens?: Awaited<ReturnType<OAuthClientProvider['tokens']>>
  discovery?: Parameters<NonNullable<OAuthClientProvider['saveDiscoveryState']>>[0]
}
interface LoginStorage {
  read(id: string): string | undefined
  write(id: string, value: string): void
  remove(id: string): void
}
let storage: LoginStorage | undefined
const sessions = new Map<string, ReturnType<typeof createSession>>()
export function configureMcpStorage(store: LoginStorage): void {
  storage = store
  sessions.clear()
}
function restore(id: string, url: string) {
  const cached = sessions.get(id)
  if (cached) return cached
  const data = storage?.read(id)
  if (!data) return
  const saved: SavedLogin = JSON.parse(data)
  if (saved.url !== url) return
  const session = createSession(id, saved)
  sessions.set(id, session)
  return session
}
function createSession(id: string, saved: SavedLogin) {
  const { redirectUrl, url } = saved
  const state = randomUUID()
  let verifier = ''
  let client: Awaited<ReturnType<OAuthClientProvider['clientInformation']>>
  let tokens: Awaited<ReturnType<OAuthClientProvider['tokens']>>
  let discovery: Parameters<NonNullable<OAuthClientProvider['saveDiscoveryState']>>[0] | undefined
  let authorization: URL | undefined
  const provider: OAuthClientProvider = {
    redirectUrl,
    clientMetadata: {
      client_name: 'Roxy',
      redirect_uris: [redirectUrl],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none'
    },
    state: () => state,
    clientInformation: () => client,
    saveClientInformation(value) {
      client = value
      persist()
    },
    tokens: () => tokens,
    saveTokens(value) {
      tokens = value
      persist()
    },
    discoveryState: () => discovery,
    saveDiscoveryState(value) {
      discovery = value
      persist()
    },
    saveCodeVerifier(value) {
      verifier = value
    },
    codeVerifier: () => verifier,
    invalidateCredentials(scope) {
      if (scope === 'all' || scope === 'tokens') tokens = undefined
      if (scope === 'all' || scope === 'client') client = undefined
      if (scope === 'all' || scope === 'discovery') discovery = undefined
      if (scope === 'all' || scope === 'verifier') verifier = ''
      persist()
    },
    redirectToAuthorization(url) {
      authorization = url
    }
  }

  function persist(): void {
    // Ignore callbacks from superseded sessions and never save an unfinished login.
    if (sessions.get(id)?.provider !== provider) return
    if (!tokens || !client) storage?.remove(id)
    else storage?.write(id, JSON.stringify({ url, redirectUrl, client, tokens, discovery }))
  }
  client = saved.client
  tokens = saved.tokens
  discovery = saved.discovery
  return {
    url,
    provider,
    persist,
    get authorization() {
      return authorization
    },
    get state() {
      return state
    }
  }
}

export function forgetMcpLogin(id: string): void {
  sessions.delete(id)
  storage?.remove(id)
}

export function remoteOptions(id: string, cfg: McpRemoteConfig) {
  const requestInit = { headers: cfg.headers }
  if (new Headers(cfg.headers).has('authorization')) return { requestInit, challenge: undefined }
  const session = restore(id, cfg.url)
  const provider = session?.url === cfg.url ? session.provider : undefined
  const options = {
    requestInit,
    challenge: undefined as ReturnType<typeof extractWWWAuthenticateParams> | undefined,
    fetch: async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers)
      const tokens = await provider?.tokens()
      if (
        tokens &&
        new URL(input instanceof Request ? input.url : input).origin !== new URL(cfg.url).origin
      )
        throw new Error('Unexpected MCP origin')
      if (tokens) headers.set('Authorization', `Bearer ${tokens.access_token}`)
      let res = await fetch(input, { ...init, headers })
      if (res.status === 401 && provider && tokens?.refresh_token) {
        const challenge = extractWWWAuthenticateParams(res)
        options.challenge = challenge
        if (
          (await auth(provider, { serverUrl: cfg.url, ...challenge, fetchFn: timedFetch })) ===
          'AUTHORIZED'
        ) {
          options.challenge = undefined
          await res.body?.cancel()
          headers.set('Authorization', `Bearer ${(await provider.tokens())!.access_token}`)
          res = await fetch(input, { ...init, headers })
        }
      }
      if (res.status === 401) options.challenge = extractWWWAuthenticateParams(res)
      return res
    }
  }
  return options
}

const timedFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: AbortSignal.timeout(15000) })

export async function loginMcp(
  id: string,
  serverUrl: string,
  challenge: ReturnType<typeof extractWWWAuthenticateParams>,
  signal: AbortSignal,
  open: (url: string) => Promise<void>
): Promise<void> {
  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  try {
    await once(listener, 'listening', { signal })
    const addr = listener.address()
    if (!addr || typeof addr === 'string') throw new Error('OAuth listener unavailable')
    const redirectUrl = `http://127.0.0.1:${addr.port}/callback`
    const session = createSession(id, { url: serverUrl, redirectUrl })
    const { provider } = session
    const params = { serverUrl, ...challenge, fetchFn: timedFetch }
    await auth(provider, params)
    signal.throwIfAborted()
    if (
      !session.authorization ||
      (session.authorization.protocol !== 'https:' &&
        !(
          session.authorization.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(session.authorization.hostname)
        ))
    )
      throw new Error('Invalid OAuth login URL')
    const url = session.authorization.href
    const authorizationCode = await new Promise<string>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      listener.on('request', (req, res) => {
        const callback = URL.parse(req.url ?? '/', redirectUrl)
        if (
          !callback ||
          req.method !== 'GET' ||
          callback.origin !== new URL(redirectUrl).origin ||
          callback.pathname !== '/callback' ||
          callback.searchParams.get('state') !== session.state
        ) {
          res.writeHead(400).end()
          return
        }
        const code = callback.searchParams.get('code')
        if (!code || callback.searchParams.has('error')) {
          res.writeHead(400).end('Sign-in failed. Return to Roxy.')
          reject(new Error('OAuth sign-in declined'))
          return
        }
        res.end('Return to Roxy to check your connection. You can close this tab.')
        resolve(code)
      })
      open(url).catch(reject)
    })
    if ((await auth(provider, { ...params, authorizationCode })) !== 'AUTHORIZED')
      throw new Error('OAuth sign-in failed')
    signal.throwIfAborted()
    sessions.set(id, session)
    session.persist()
  } finally {
    listener.close()
    listener.closeAllConnections()
  }
}
