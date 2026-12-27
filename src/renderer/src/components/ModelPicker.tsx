import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject
} from 'react'
import { createPortal } from 'react-dom'
import {
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Image,
  RefreshCw,
  Search,
  Wrench,
  X
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { buildModelIndex, buildProviderModelRows, countMatchesByProvider } from '../lib/modelRows'
import { modelLabel, resolveProviderModel } from '@shared/models'
import { matchPromptName, isPromptName } from '@shared/prompt'
import { useRoxyStore } from '../lib/store'
import { resolveSessionConfig } from '@shared/session-config'
import { ProviderLogo } from '../lib/providerLogos'
import { triggerClass } from './InferenceControls'
import { PromptSelectModal } from './PromptSelectModal'
import { useMenuAnchor } from '../lib/useMenuAnchor'
import { rowOffsets, visibleRange } from '../lib/windowing'
import { cn } from '../lib/cn'
import type { SessionConfig } from '@shared/session-config'
import type { ConnectedProvider } from '@shared/types'

const MENU_W = 320
const ROW_H = 32

function useWindow(
  ref: React.RefObject<HTMLElement>,
  open: boolean
): { band: { top: number; height: number }; reset: () => void } {
  const [band, setBand] = useState({ top: 0, height: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!open || !el) return
    setBand({ top: el.scrollTop, height: el.clientHeight })
    const onScroll = (): void => setBand({ top: el.scrollTop, height: el.clientHeight })
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [ref, open])
  const reset = useCallback((): void => {
    const el = ref.current
    if (!el) return
    el.scrollTop = 0
    setBand((b) => (b.top === 0 ? b : { top: 0, height: el.clientHeight || b.height }))
  }, [ref])
  return { band, reset }
}

/** The composer opens upward; bot settings opens downward outside its scrolling pane. */
export function ModelPicker({
  side = 'top',
  width = MENU_W,
  outsideRef
}: {
  side?: 'top' | 'bottom'
  width?: number
  outsideRef?: RefObject<HTMLElement>
} = {}): JSX.Element {
  const providers = useRoxyStore((s) => s.providers)
  const settings = useRoxyStore((s) => s.settings)
  const activeChat = useRoxyStore((s) => s.chats.find((c) => c.id === s.activeChatId))
  const selectModel = useRoxyStore((s) => s.selectModel)
  const models = useRoxyStore((s) => s.modelCatalog)
  const modelsTried = useRoxyStore((s) => s.modelsTried)
  const modelErrors = useRoxyStore((s) => s.modelErrors)
  const modelsLoading = useRoxyStore((s) => s.modelsLoading)
  const ensureModels = useRoxyStore((s) => s.ensureModels)
  const hiddenModels = useRoxyStore((s) => s.hiddenModels)
  return (
    <ModelPickerView
      {...{
        providers,
        config: resolveSessionConfig(activeChat, settings),
        models,
        modelsTried,
        modelsLoading,
        modelErrors,
        ensureModels,
        hiddenModels,
        selectModel,
        side,
        width,
        outsideRef
      }}
    />
  )
}

type PickerProps = Pick<
  ReturnType<typeof useRoxyStore.getState>,
  'modelsTried' | 'modelsLoading' | 'modelErrors' | 'ensureModels' | 'hiddenModels' | 'selectModel'
> & {
  providers: Pick<ConnectedProvider, 'id' | 'name' | 'seedId' | 'defaultModel'>[]
  config: SessionConfig
  models: ReturnType<typeof useRoxyStore.getState>['modelCatalog']
  side?: 'top' | 'bottom'
  width?: number
  outsideRef?: RefObject<HTMLElement>
  disabled?: boolean
  settingsPath?: string
  refreshModels?: (id: string) => void
}
export function ModelPickerView({
  providers,
  config,
  models,
  modelsTried,
  modelsLoading,
  modelErrors,
  ensureModels,
  hiddenModels,
  selectModel,
  side = 'top',
  width = MENU_W,
  outsideRef,
  disabled,
  refreshModels,
  settingsPath = '/settings'
}: PickerProps): JSX.Element {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const setActivePromptId = useRoxyStore((s) => s.setActivePromptId)
  const ensureHiddenModels = useRoxyStore((s) => s.ensureHiddenModels)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [promptModalTarget, setPromptModalTarget] = useState<{
    modelId: string
    modelName: string
  } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const carouselRef = useRef<HTMLDivElement>(null)
  const activeTabRef = useRef<HTMLButtonElement>(null)

  const anchor = useMenuAnchor(rootRef, open, width, {
    gap: 8,
    maxHeight: 380,
    side,
    fixed: true,
    outsideRef
  })
  const { band, reset: resetScroll } = useWindow(listRef, open)
  const [accountOverflow, setAccountOverflow] = useState({ before: false, after: false })
  const activeProvider = useMemo(
    () =>
      (config.providerId ? providers.find((p) => p.id === config.providerId) : providers[0]) ??
      null,
    [providers, config.providerId]
  )
  const selectedModel = activeProvider?.id === config.providerId ? config.model : null
  const activeModel =
    activeProvider?.seedId === 'github-copilot'
      ? resolveProviderModel(activeProvider, models[activeProvider.id] ?? [], selectedModel)
      : selectedModel

  const [selectedProviderId, setSelectedProviderId] = useState<string>('')
  useEffect(() => {
    if (open) setSelectedProviderId(activeProvider?.id ?? providers[0]?.id ?? '')
  }, [open, activeProvider?.id, providers])

  const currentProvider = useMemo(
    () =>
      providers.find((p) => p.id === selectedProviderId) ?? activeProvider ?? providers[0] ?? null,
    [providers, selectedProviderId, activeProvider]
  )

  // Load active account now; other accounts load only when selected.
  useEffect(() => {
    void ensureHiddenModels()
    if (activeProvider) void ensureModels(activeProvider.id)
  }, [activeProvider, ensureModels, ensureHiddenModels])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  useEffect(() => {
    if (open && selectedProviderId) void ensureModels(selectedProviderId)
  }, [open, selectedProviderId, ensureModels])

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent): void => {
      const target = e.target as Node
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Reset scroll when query or provider tab changes
  useLayoutEffect(() => {
    resetScroll()
  }, [query, selectedProviderId, resetScroll])

  // Auto-scroll the active tab into view in the carousel
  useLayoutEffect(() => {
    const tab = activeTabRef.current
    const rail = carouselRef.current
    if (!open || !tab || !rail) return
    const tabRect = tab.getBoundingClientRect()
    const railRect = rail.getBoundingClientRect()
    rail.scrollLeft += tabRect.left - railRect.left + (tabRect.width - railRect.width) / 2
  }, [open, selectedProviderId])

  useLayoutEffect(() => {
    const rail = carouselRef.current
    if (!open || !rail) return
    const measure = (): void => {
      const offset = Math.abs(rail.scrollLeft)
      const before = offset > 1
      const after = rail.scrollWidth - rail.clientWidth - offset > 1
      setAccountOverflow((previous) =>
        previous.before === before && previous.after === after ? previous : { before, after }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(rail)
    rail.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      rail.removeEventListener('scroll', measure)
    }
  }, [open, providers.length])

  useEffect(() => {
    const rail = carouselRef.current
    if (!open || !rail) return
    const onWheel = (e: WheelEvent): void => {
      // Leave horizontal/diagonal trackpad gestures and pinch zoom native.
      if (e.ctrlKey || e.shiftKey || e.deltaX !== 0 || !e.deltaY) return
      if (rail.scrollWidth <= rail.clientWidth) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rail.clientWidth : 1
      const direction = getComputedStyle(rail).direction === 'rtl' ? -1 : 1
      e.preventDefault()
      rail.scrollLeft += e.deltaY * unit * direction
    }
    // React wheel handlers are passive; cancel the default vertical scroll here.
    rail.addEventListener('wheel', onWheel, { passive: false })
    return () => rail.removeEventListener('wheel', onWheel)
  }, [open])

  const index = useMemo(() => buildModelIndex(models), [models])
  const q = query.trim().toLowerCase()

  const currentCatalog = useMemo(
    () => (currentProvider ? (models[currentProvider.id] ?? []) : []),
    [currentProvider, models]
  )

  const rows = useMemo(() => {
    if (!currentProvider) return []
    return buildProviderModelRows({
      provider: currentProvider,
      catalog: currentCatalog,
      index,
      query,
      hidden: hiddenModels
    })
  }, [currentProvider, currentCatalog, index, query, hiddenModels])

  const matchCounts = useMemo(() => {
    if (!q) return {}
    return countMatchesByProvider({
      providers,
      catalogs: models,
      index,
      query,
      hidden: hiddenModels
    })
  }, [providers, models, index, query, hiddenModels, q])

  const otherMatches = useMemo(() => {
    if (!q) return []
    return providers
      .filter((p) => p.id !== currentProvider?.id && (matchCounts[p.id] ?? 0) > 0)
      .map((p) => ({
        id: p.id,
        seedId: p.seedId,
        name: p.name,
        count: matchCounts[p.id] ?? 0
      }))
  }, [q, providers, currentProvider?.id, matchCounts])

  const offsets = useMemo(
    () => rowOffsets(new Array<number>(rows.length).fill(ROW_H)),
    [rows.length]
  )
  const totalH = offsets.length ? offsets[offsets.length - 1] : 0
  const { first, last } = useMemo(
    () =>
      visibleRange(offsets, rows.length, band.top, band.height || Number(anchor.maxHeight) || 360),
    [offsets, rows.length, band.top, band.height, anchor.maxHeight]
  )
  const visibleRows = rows.slice(first, last)

  const loading = Boolean(
    currentProvider &&
    (modelsLoading[currentProvider.id] ||
      (!models[currentProvider.id] && !modelsTried[currentProvider.id]))
  )

  const allHidden = Boolean(
    currentProvider && (models[currentProvider.id] ?? []).length > 0 && rows.length === 0
  )

  const triggerLabel = useMemo(() => {
    if (!activeModel) return t('models.selectModel')
    if (!activeProvider) return activeModel
    const name = index.get(`${activeProvider.id}:${activeModel}`)?.info.name
    return name ? modelLabel(activeProvider.seedId, name, activeModel) : activeModel
  }, [activeModel, activeProvider, index, t])

  const pick = useCallback(
    async (providerId: string, modelId: string): Promise<void> => {
      // Close FIRST. `selectModel` awaits two IPC round trips (session config,
      // then the refreshed recents), and leaving the menu up until they resolve
      // is what made a click feel like it hadn't registered.
      setOpen(false)
      setQuery('')
      await selectModel(providerId, modelId)
      if (matchPromptName(modelId) === null && !config.promptId) {
        const name = index.get(`${providerId}:${modelId}`)?.info.name || modelId
        setPromptModalTarget({ modelId, modelName: name })
      } else if (matchPromptName(modelId) !== null && isPromptName(config.promptId)) {
        void setActivePromptId(null)
      }
    },
    [selectModel, config.promptId, index, setActivePromptId]
  )

  if (providers.length === 0) {
    return <span className="px-1 text-xs text-text-subtle">{t('models.noProvider')}</span>
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      // Escape closes the MENU and stops there. The document listener below is
      // the fallback for when focus has left the picker, but it runs after any
      // ancestor's React handler — and the bot settings pane closes itself on
      // Escape, discarding an unsaved profile edit. Dismissing a dropdown must
      // not throw away the form behind it.
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.stopPropagation()
          setOpen(false)
        }
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className={triggerClass}
        title={activeProvider ? `${activeProvider.name}: ${triggerLabel}` : triggerLabel}
        aria-label={`${t('bots.model')}: ${triggerLabel}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        {activeProvider && (
          <ProviderLogo id={activeProvider.seedId} name={activeProvider.name} size={14} />
        )}
        <span className="max-w-[200px] truncate">{triggerLabel}</span>
        <ChevronsUpDown className="ml-auto h-3 w-3 shrink-0 opacity-60" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            data-model-picker-menu
            role="dialog"
            aria-label={t('bots.model')}
            className={cn(
              'animate-pop-in fixed z-[100] flex flex-col overflow-hidden sq-frame sq-xl sq-fill-elevated sq-ring edge edge-strong edge-panel rounded-xl border border-border bg-elevated shadow-float',
              side === 'bottom' ? 'origin-top-left' : 'origin-bottom-left'
            )}
            style={anchor}
          >
            {/* Provider Carousel */}
            <div className="shrink-0 border-b border-border/70 px-2 pb-2 pt-2">
              <div className="mb-1 flex h-6 items-center justify-between px-1">
                <span className="text-[10px] font-medium tracking-wide text-text-subtle">
                  {t('models.accounts')}
                  <span aria-hidden="true" className="ms-1.5 font-normal tabular-nums opacity-70">
                    {providers.length}
                  </span>
                </span>
                {refreshModels && currentProvider && (
                  <button
                    type="button"
                    title={t('hosting.refreshModels')}
                    aria-label={t('hosting.refreshModels')}
                    disabled={loading}
                    onClick={() => refreshModels(currentProvider.id)}
                    className="ms-auto flex h-6 items-center gap-1.5 rounded px-1.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
                  >
                    <span className="tabular-nums">{currentCatalog.length}</span>
                    <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
                  </button>
                )}
                {(accountOverflow.before || accountOverflow.after) && (
                  <div className="flex items-center gap-0.5">
                    {(['before', 'after'] as const).map((direction) => (
                      <button
                        key={direction}
                        type="button"
                        aria-label={t(
                          direction === 'before' ? 'models.previousAccounts' : 'models.nextAccounts'
                        )}
                        title={t(
                          direction === 'before' ? 'models.previousAccounts' : 'models.nextAccounts'
                        )}
                        disabled={!accountOverflow[direction]}
                        onClick={() => {
                          const rail = carouselRef.current
                          if (!rail) return
                          const sign = getComputedStyle(rail).direction === 'rtl' ? -1 : 1
                          rail.scrollLeft +=
                            (direction === 'before' ? -1 : 1) *
                            sign *
                            Math.max(80, rail.clientWidth - 80)
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 active:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent/60 disabled:pointer-events-none disabled:opacity-25"
                      >
                        {direction === 'before' ? (
                          <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 rtl:rotate-180" />
                        ) : (
                          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 rtl:rotate-180" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div
                ref={carouselRef}
                data-provider-carousel
                role="group"
                aria-label={t('models.accounts')}
                onKeyDown={(e) => {
                  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
                  const tabs = Array.from(e.currentTarget.querySelectorAll('button'))
                  const index = tabs.indexOf(e.target as HTMLButtonElement)
                  if (index < 0) return
                  const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
                  let next: number
                  if (e.key === 'Home') next = 0
                  else if (e.key === 'End') next = tabs.length - 1
                  else if (e.key === 'ArrowRight') next = index + (rtl ? -1 : 1)
                  else if (e.key === 'ArrowLeft') next = index + (rtl ? 1 : -1)
                  else return
                  e.preventDefault()
                  const tab = tabs[Math.max(0, Math.min(tabs.length - 1, next))]
                  tab.focus({ preventScroll: true })
                  tab.click()
                }}
                className="flex items-start gap-1 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {providers.map((p) => {
                  const isSelected = p.id === currentProvider?.id
                  const count = matchCounts[p.id]
                  const hasQuery = Boolean(q)
                  const hasMatches = (count ?? 0) > 0
                  const characters = Array.from(p.name)
                  // Preserve the suffix to distinguish numbered sibling accounts.
                  const label =
                    characters.length > 24
                      ? `${characters.slice(0, 17).join('')}…${characters.slice(-6).join('')}`
                      : p.name

                  return (
                    <button
                      key={p.id}
                      ref={isSelected ? activeTabRef : undefined}
                      type="button"
                      onClick={() => {
                        setSelectedProviderId(p.id)
                        void ensureModels(p.id)
                      }}
                      title={p.name}
                      aria-label={p.name}
                      aria-pressed={isSelected}
                      className={cn(
                        'group relative flex w-[76px] shrink-0 flex-col items-center rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-accent/60',
                        isSelected
                          ? 'text-text-muted'
                          : 'text-text-subtle hover:bg-surface-2 hover:text-text-muted active:bg-accent/5',
                        hasQuery && !hasMatches && !isSelected && 'opacity-40 hover:opacity-75'
                      )}
                    >
                      <div
                        className={cn(
                          'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface',
                          isSelected && 'bg-accent/10 ring-1 ring-inset ring-accent/25'
                        )}
                      >
                        <ProviderLogo id={p.seedId} name={p.name} size={20} />
                        {isSelected && !hasQuery && (
                          <span className="absolute -bottom-0.5 -end-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-accent text-on-accent ring-2 ring-elevated">
                            <Check aria-hidden="true" className="h-2 w-2" strokeWidth={3} />
                          </span>
                        )}
                        {hasQuery && count !== undefined && count > 0 && (
                          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent/90 px-1.5 py-0.5 text-[10px] font-semibold text-on-accent shadow-xs">
                            {count > 99 ? '99+' : count}
                          </span>
                        )}
                      </div>
                      <span
                        aria-hidden="true"
                        className="mt-1 w-full truncate px-0.5 text-center text-[10px] leading-[14px] tracking-[0.01em]"
                      >
                        {label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Search Input (above model list) */}
            <div className="flex shrink-0 items-center gap-2 border-b border-border/70 px-3 py-2 bg-surface/20">
              <Search className="h-3.5 w-3.5 shrink-0 text-text-subtle" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('models.search')}
                className="w-full bg-transparent text-xs text-text outline-none placeholder:text-text-subtle"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded p-0.5 text-text-subtle transition hover:bg-white/10 hover:text-text"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* No vertical padding on the scroller: `scrollTop` is measured from
              the padding box, so any padding here would offset every row
              against the windowing math that positions them. */}
            <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
              {rows.length > 0 && (
                // Spacers stand in for the rows we didn't mount, so the scrollbar
                // reflects the full list and the visible slice lands at the right
                // offset.
                <>
                  <div style={{ height: offsets[first] }} />
                  {visibleRows.map((row) => {
                    const isCurrentActive =
                      row.providerId === activeProvider?.id && row.modelId === activeModel
                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => pick(row.providerId, row.modelId)}
                        style={{ height: ROW_H }}
                        className={cn(
                          'group flex w-full items-center gap-2 px-3 text-left text-xs transition',
                          isCurrentActive
                            ? 'bg-accent/15 font-medium text-text'
                            : 'text-text-muted hover:bg-white/5 hover:text-text'
                        )}
                      >
                        <Check
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isCurrentActive ? 'text-accent' : 'opacity-0'
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate" title={row.label}>
                          {row.label}
                        </span>
                        {row.info?.reasoning && (
                          <span title={t('models.reasoning')}>
                            <Brain className="h-3 w-3 shrink-0 text-accent" />
                          </span>
                        )}
                        {row.info?.toolCall && (
                          <span title={t('models.tools')}>
                            <Wrench className="h-3 w-3 shrink-0 text-success" />
                          </span>
                        )}
                        {row.info?.imageCapable && (
                          <span title={t('models.imageGeneration')}>
                            <Image className="h-3 w-3 shrink-0 text-accent" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                  <div style={{ height: totalH - offsets[last] }} />
                </>
              )}

              {rows.length === 0 && loading && (
                <div className="px-3 py-4 text-center text-xs text-text-subtle">
                  {t('models.loading')}
                </div>
              )}

              {rows.length === 0 && !loading && q && (
                <div className="px-3 py-3 text-xs text-text-subtle">
                  <div>
                    {t('models.noMatchInProvider', {
                      query,
                      provider: currentProvider?.name ?? ''
                    })}
                  </div>
                  {otherMatches.length > 0 && (
                    <div className="mt-2.5">
                      <div className="text-[11px] font-medium text-text-subtle">
                        {t('models.matchesInOther')}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {otherMatches.map((other) => (
                          <button
                            key={other.id}
                            type="button"
                            onClick={() => {
                              setSelectedProviderId(other.id)
                              void ensureModels(other.id)
                            }}
                            className="flex items-center gap-1.5 rounded-md border border-border/60 bg-white/[0.04] px-2 py-1 text-xs text-text transition hover:bg-white/10"
                          >
                            <ProviderLogo id={other.seedId} name={other.name} size={13} />
                            <span>{other.name}</span>
                            <span className="rounded-full bg-accent/20 px-1 py-0.5 text-[10px] font-semibold text-accent">
                              {other.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {rows.length === 0 && !loading && !q && allHidden && (
                <div className="px-3 py-3 text-xs text-text-subtle">
                  <Trans
                    i18nKey="models.allHidden"
                    components={{
                      settings: (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false)
                            navigate(settingsPath)
                          }}
                          className="text-accent hover:underline"
                        />
                      )
                    }}
                  />
                </div>
              )}

              {rows.length === 0 && !loading && !q && !allHidden && (
                <div className="px-3 py-3 text-xs text-text-subtle">
                  <p role="status">
                    {currentProvider?.seedId === 'github-copilot'
                      ? t('models.copilotUnavailable')
                      : currentProvider && modelErrors[currentProvider.id] === 'authentication'
                        ? t('models.authenticationFailed', { provider: currentProvider.name })
                        : t('models.accountUnavailable', { provider: currentProvider?.name ?? '' })}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (currentProvider)
                          void (refreshModels ?? ensureModels)(currentProvider.id)
                      }}
                      className="text-accent hover:underline"
                    >
                      {t('models.retry')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        navigate(settingsPath)
                      }}
                      className="text-text-muted hover:underline"
                    >
                      {t('models.checkConnection')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
      {promptModalTarget && (
        <PromptSelectModal
          modelName={promptModalTarget.modelName}
          currentPromptId={config.promptId}
          onClose={() => setPromptModalTarget(null)}
          onSelect={(promptId) => {
            void setActivePromptId(promptId)
            setPromptModalTarget(null)
          }}
        />
      )}
    </div>
  )
}
