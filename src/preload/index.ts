import type { AnimationState } from '../shared/animation-tools'
import type { CheatState } from '../shared/cheat'
import type { EngineeringState } from '../shared/engineering-tools'
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { exposeNarrete } from './narrete'
import { CHANNELS } from '../shared/ipc'
import type {
  AutomationDelta,
  RoxyApi,
  LlmDelta,
  BrowserState,
  BrowserTab,
  BrowserProxyConfig,
  RemoteState,
  McpTunnelState,
  RemoteDelta,
  SessionsUpdated,
  MessagesUpdated,
  SubagentDelta,
  UpdateState
} from '../shared/api'
import type { CliProxyState } from '../shared/cliproxy'
import type { ResolvedTheme } from '../shared/theme'
import type { MotionPreference } from '../shared/motion'
import type { AppSettings } from '../shared/types'
import type { BackgroundState } from '../shared/background'
import type { VoiceEvent } from '../shared/voice'
import type { NotificationSoundLibrary } from '../shared/notification-sounds'

/**
 * The typed bridge exposed to the renderer as `window.roxy`. Every method maps
 * to an ipcMain.handle channel registered in src/main/ipc/index.ts.
 */
const roxy: RoxyApi = {
  files: {
    list: (sessionId, path) => ipcRenderer.invoke(CHANNELS.filesList, sessionId, path),
    openFolder: (sessionId, path) => ipcRenderer.invoke(CHANNELS.filesOpenFolder, sessionId, path),
    read: (sessionId, path) => ipcRenderer.invoke(CHANNELS.filesRead, sessionId, path),
    write: (sessionId, path, content, expectedRevision) =>
      ipcRenderer.invoke(CHANNELS.filesWrite, sessionId, path, content, expectedRevision),
    delete: (sessionId, path) => ipcRenderer.invoke(CHANNELS.filesDelete, sessionId, path),
    create: (sessionId, path, isDirectory) =>
      ipcRenderer.invoke(CHANNELS.filesCreate, sessionId, path, isDirectory),
    rename: (sessionId, oldPath, newPath) =>
      ipcRenderer.invoke(CHANNELS.filesRename, sessionId, oldPath, newPath),
    onChanged: (handler) => {
      const listener = (_e: unknown, payload: { sessionId?: string; root?: string }): void =>
        handler(payload)
      ipcRenderer.on(CHANNELS.filesChanged, listener)
      return () => {
        ipcRenderer.removeListener(CHANNELS.filesChanged, listener)
      }
    },
    diagnostics: (sessionId, path, content) =>
      ipcRenderer.invoke(CHANNELS.filesDiagnostics, sessionId, path, content),
    search: (sessionId, query, options) =>
      ipcRenderer.invoke(CHANNELS.filesSearch, sessionId, query, options),
    replace: (sessionId, query, replacement, options, paths) =>
      ipcRenderer.invoke(CHANNELS.filesReplace, sessionId, query, replacement, options, paths)
  },
  hosting: {
    subscriptions: () => ipcRenderer.invoke(CHANNELS.hostingSubscriptions),
    list: () => ipcRenderer.invoke(CHANNELS.hostingList),
    pair: (name, address, key) => ipcRenderer.invoke(CHANNELS.hostingPair, name, address, key),
    forget: (id) => ipcRenderer.invoke(CHANNELS.hostingForget, id),
    call: (id, action) => ipcRenderer.invoke(CHANNELS.hostingCall, id, action)
  },
  animation: {
    demo: (id, play) => ipcRenderer.invoke(CHANNELS.animationDemo, id, play),
    browse: (query, cursor) => ipcRenderer.invoke(CHANNELS.animationBrowse, query, cursor),
    media: (id, key) => ipcRenderer.invoke(CHANNELS.animationMedia, id, key),
    library: () => ipcRenderer.invoke(CHANNELS.animationLibrary),
    guide: (id) => ipcRenderer.invoke(CHANNELS.animationGuide, id),
    importLibrary: () => ipcRenderer.invoke(CHANNELS.animationImport),
    state: () => ipcRenderer.invoke(CHANNELS.animationState),
    update: (patch) => ipcRenderer.invoke(CHANNELS.animationUpdate, patch),
    install: (workshopOnly) => ipcRenderer.invoke(CHANNELS.animationInstall, workshopOnly),
    installBlocks: () => ipcRenderer.invoke(CHANNELS.blockInstall),
    installAlpine: () => ipcRenderer.invoke(CHANNELS.alpineInstall),
    cancel: () => ipcRenderer.invoke(CHANNELS.animationCancel),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: AnimationState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.animationChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.animationChanged, handler)
    }
  },
  cheat: {
    state: () => ipcRenderer.invoke(CHANNELS.cheatState),
    update: (patch) => ipcRenderer.invoke(CHANNELS.cheatUpdate, patch),
    download: (id) => ipcRenderer.invoke(CHANNELS.cheatDownload, id),
    cancel: () => ipcRenderer.invoke(CHANNELS.cheatCancel),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: CheatState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.cheatChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.cheatChanged, handler)
    }
  },
  engineering: {
    state: () => ipcRenderer.invoke(CHANNELS.engineeringState),
    install: (id, consent, repair) =>
      ipcRenderer.invoke(CHANNELS.engineeringInstall, id, consent, repair),
    installAll: (consent) => ipcRenderer.invoke(CHANNELS.engineeringInstallAll, consent),
    selectWireshark: () => ipcRenderer.invoke(CHANNELS.engineeringSelectWireshark),
    update: (patch) => ipcRenderer.invoke(CHANNELS.engineeringUpdate, patch),
    cancel: () => ipcRenderer.invoke(CHANNELS.engineeringCancel),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: EngineeringState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.engineeringChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.engineeringChanged, handler)
    }
  },
  narrete: {
    start: (id, chatId) => ipcRenderer.invoke(CHANNELS.narreteStart, id, chatId),
    cancel: (id) => ipcRenderer.invoke(CHANNELS.narreteCancel, id)
  },
  voice: {
    state: () => ipcRenderer.invoke(CHANNELS.voiceState),
    update: (patch) => ipcRenderer.invoke(CHANNELS.voiceUpdate, patch),
    devices: () => ipcRenderer.invoke(CHANNELS.voiceDevices),
    privacy: () => ipcRenderer.invoke(CHANNELS.voicePrivacy),
    download: (id) => ipcRenderer.invoke(CHANNELS.voiceDownload, id),
    cancelDownload: () => ipcRenderer.invoke(CHANNELS.voiceCancelDownload),
    remove: (id) => ipcRenderer.invoke(CHANNELS.voiceRemove, id),
    start: (id, chatId, options) => ipcRenderer.invoke(CHANNELS.voiceStart, id, chatId, options),
    stop: (id, finalize) => ipcRenderer.invoke(CHANNELS.voiceStop, id, finalize),
    listen: (id) => ipcRenderer.invoke(CHANNELS.voiceListen, id),
    unlisten: (id) => ipcRenderer.invoke(CHANNELS.voiceUnlisten, id),
    onEvent: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, event: VoiceEvent): void =>
        callback(event)
      ipcRenderer.on(CHANNELS.voiceEvent, handler)
      return () => ipcRenderer.removeListener(CHANNELS.voiceEvent, handler)
    }
  },
  bots: {
    list: () => ipcRenderer.invoke(CHANNELS.botsList),
    reorder: (ids) => ipcRenderer.invoke(CHANNELS.botsReorder, ids),
    create: (username) => ipcRenderer.invoke(CHANNELS.botsCreate, username),
    update: (id, patch) => ipcRenderer.invoke(CHANNELS.botsUpdate, id, patch),
    remove: (id) => ipcRenderer.invoke(CHANNELS.botsRemove, id),
    jobs: (botId) => ipcRenderer.invoke(CHANNELS.botsJobs, botId),
    saveJob: (input, id) => ipcRenderer.invoke(CHANNELS.botsSaveJob, input, id),
    removeJob: (id) => ipcRenderer.invoke(CHANNELS.botsRemoveJob, id),
    runJob: (id) => ipcRenderer.invoke(CHANNELS.botsRunJob, id),
    onChanged: (callback) => {
      const handler = (): void => callback()
      ipcRenderer.on(CHANNELS.botsChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.botsChanged, handler)
    }
  },
  automation: {
    snapshot: () => ipcRenderer.invoke(CHANNELS.automationSnapshot),
    wake: () => ipcRenderer.invoke(CHANNELS.automationWake),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, chatId: string): void => callback(chatId)
      ipcRenderer.on(CHANNELS.automationChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.automationChanged, handler)
    },
    onDelta: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: AutomationDelta): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.automationDelta, handler)
      return () => ipcRenderer.removeListener(CHANNELS.automationDelta, handler)
    }
  },
  settings: {
    getAll: () => ipcRenderer.invoke(CHANNELS.settingsGetAll),
    setActiveProvider: (providerId, model) =>
      ipcRenderer.invoke(CHANNELS.settingsSetActiveProvider, providerId, model),
    setActiveAgent: (agentId) => ipcRenderer.invoke(CHANNELS.settingsSetActiveAgent, agentId),
    setReasoningEffort: (level) => ipcRenderer.invoke(CHANNELS.settingsSetReasoningEffort, level),
    setContextLimit: (limit) => ipcRenderer.invoke(CHANNELS.settingsSetContextLimit, limit),
    setAutoWorkstream: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetAutoWorkstream, enabled),
    setOverlayMode: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetOverlayMode, enabled),
    setOverlayKeybind: (keybind) => ipcRenderer.invoke(CHANNELS.settingsSetOverlayKeybind, keybind),
    setUserProfile: (profile) => ipcRenderer.invoke(CHANNELS.settingsSetUserProfile, profile),
    setActivePromptId: (id) => ipcRenderer.invoke(CHANNELS.settingsSetActivePromptId, id),
    setFreshWorkstream: (enabled) =>
      ipcRenderer.invoke(CHANNELS.settingsSetFreshWorkstream, enabled),
    setWorktreeSetupCommand: (command) =>
      ipcRenderer.invoke(CHANNELS.settingsSetWorktreeSetupCommand, command),
    setBranchPrefix: (prefix) => ipcRenderer.invoke(CHANNELS.settingsSetBranchPrefix, prefix),
    setNotifyOnComplete: (enabled) =>
      ipcRenderer.invoke(CHANNELS.settingsSetNotifyOnComplete, enabled),
    setNarreteEnabled: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetNarreteEnabled, enabled),
    setWorktreeRoot: (dir) => ipcRenderer.invoke(CHANNELS.settingsSetWorktreeRoot, dir),
    defaultWorktreeRoot: () => ipcRenderer.invoke(CHANNELS.settingsDefaultWorktreeRoot),
    setLanguage: (language) => ipcRenderer.invoke(CHANNELS.settingsSetLanguage, language),
    setMotion: (motion) => ipcRenderer.invoke(CHANNELS.settingsSetMotion, motion),
    setTtsEnabled: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetTtsEnabled, enabled),
    setTtsAutoStart: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetTtsAutoStart, enabled),
    setTtsModel: (model) => ipcRenderer.invoke(CHANNELS.settingsSetTtsModel, model),
    setTtsIndex: (index) => ipcRenderer.invoke(CHANNELS.settingsSetTtsIndex, index),
    setTtsMode: (mode) => ipcRenderer.invoke(CHANNELS.settingsSetTtsMode, mode),
    setTtsTranslate: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetTtsTranslate, enabled),
    setTtsLang: (lang) => ipcRenderer.invoke(CHANNELS.settingsSetTtsLang, lang),
    setTtsSpeed: (speed) => ipcRenderer.invoke(CHANNELS.settingsSetTtsSpeed, speed),
    setTtsApiKey: (apiKey) => ipcRenderer.invoke(CHANNELS.settingsSetTtsApiKey, apiKey),
    setTtsProvider: (provider) => ipcRenderer.invoke(CHANNELS.settingsSetTtsProvider, provider),
    setTtsOpenaiConfig: (config) => ipcRenderer.invoke(CHANNELS.settingsSetTtsOpenaiConfig, config),
    setFishAudioApiKey: (apiKey) => ipcRenderer.invoke(CHANNELS.settingsSetFishAudioApiKey, apiKey),
    setFishAudioModel: (model) => ipcRenderer.invoke(CHANNELS.settingsSetFishAudioModel, model),
    setFishAudioVoice: (voice) => ipcRenderer.invoke(CHANNELS.settingsSetFishAudioVoice, voice),
    setFishAudioMaxWords: (maxWords) =>
      ipcRenderer.invoke(CHANNELS.settingsSetFishAudioMaxWords, maxWords),
    setVtuberEnabled: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetVtuberEnabled, enabled),
    setVtuberModelPath: (path) => ipcRenderer.invoke(CHANNELS.settingsSetVtuberModelPath, path),
    setVtuberVisionEnabled: (enabled) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberVisionEnabled, enabled),
    setVtuberCameraDevice: (deviceId) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberCameraDevice, deviceId),
    setVtuberVadEnabled: (enabled) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberVadEnabled, enabled),
    setVtuberDetached: (detached) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberDetached, detached),
    setVtuberShowChatBubble: (show) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberShowChatBubble, show),
    setVtuberShowStatus: (show) => ipcRenderer.invoke(CHANNELS.settingsSetVtuberShowStatus, show),
    setVtuberFollowCursor: (follow) =>
      ipcRenderer.invoke(CHANNELS.settingsSetVtuberFollowCursor, follow),
    resetVtuberPosition: () => ipcRenderer.invoke(CHANNELS.settingsResetVtuberPosition),
    setDiscordRpcEnabled: (enabled) =>
      ipcRenderer.invoke(CHANNELS.settingsSetDiscordRpcEnabled, enabled),
    setDiscordRpcClientId: (clientId) =>
      ipcRenderer.invoke(CHANNELS.settingsSetDiscordRpcClientId, clientId),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, settings: AppSettings): void =>
        callback(settings)
      ipcRenderer.on(CHANNELS.settingsChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.settingsChanged, handler)
    },
    onMotionChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, motion: MotionPreference): void =>
        callback(motion)
      ipcRenderer.on(CHANNELS.settingsMotionChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.settingsMotionChanged, handler)
    },
    completeOnboarding: () => ipcRenderer.invoke(CHANNELS.settingsCompleteOnboarding),
    reset: () => ipcRenderer.invoke(CHANNELS.settingsReset),
    getTelemetry: () => ipcRenderer.invoke(CHANNELS.settingsGetTelemetry),
    setTelemetry: (enabled) => ipcRenderer.invoke(CHANNELS.settingsSetTelemetry, enabled)
  },
  notifications: {
    soundLibrary: () => ipcRenderer.invoke(CHANNELS.notifySoundsGet),
    importSound: () => ipcRenderer.invoke(CHANNELS.notifySoundsImport),
    selectSound: (id) => ipcRenderer.invoke(CHANNELS.notifySoundsSelect, id),
    deleteSound: (id) => ipcRenderer.invoke(CHANNELS.notifySoundsDelete, id),
    soundAudio: (id) => ipcRenderer.invoke(CHANNELS.notifySoundsAudio, id),
    onSoundsChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: NotificationSoundLibrary): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.notifySoundsChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.notifySoundsChanged, handler)
    },
    toast: (title, subtitle, body, chatId) =>
      ipcRenderer.invoke(CHANNELS.notifyToast, title, subtitle, body, chatId),
    takePendingActivation: () => ipcRenderer.invoke(CHANNELS.notifyTakePending),
    onActivated: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, chatId: string): void => callback(chatId)
      ipcRenderer.on(CHANNELS.notifyActivated, handler)
      return () => ipcRenderer.removeListener(CHANNELS.notifyActivated, handler)
    }
  },
  providers: {
    listConnected: () => ipcRenderer.invoke(CHANNELS.providersList),
    connect: (input) => ipcRenderer.invoke(CHANNELS.providersConnect, input),
    disconnect: (id) => ipcRenderer.invoke(CHANNELS.providersDisconnect, id),
    rename: (id, name) => ipcRenderer.invoke(CHANNELS.providersRename, id, name),
    reorder: (ids) => ipcRenderer.invoke(CHANNELS.providersReorder, ids)
  },
  chats: {
    list: () => ipcRenderer.invoke(CHANNELS.chatsList),
    create: (input) => ipcRenderer.invoke(CHANNELS.chatsCreate, input),
    fork: (id, input) => ipcRenderer.invoke(CHANNELS.chatsFork, id, input),
    rename: (id, title) => ipcRenderer.invoke(CHANNELS.chatsRename, id, title),
    remove: (id) => ipcRenderer.invoke(CHANNELS.chatsRemove, id),
    reorder: (workspacePath, ids) => ipcRenderer.invoke(CHANNELS.chatsReorder, workspacePath, ids),
    setConfig: (id, patch) => ipcRenderer.invoke(CHANNELS.chatsSetConfig, id, patch),
    setActive: (id) => ipcRenderer.invoke(CHANNELS.chatsSetActive, id),
    getActive: () => ipcRenderer.invoke(CHANNELS.chatsGetActive),
    onUpdated: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: SessionsUpdated): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.chatsUpdated, handler)
      return () => ipcRenderer.removeListener(CHANNELS.chatsUpdated, handler)
    },
    onActiveChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, chatId: string): void => callback(chatId)
      ipcRenderer.on(CHANNELS.chatsActiveChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.chatsActiveChanged, handler)
    },
    submitPrompt: (text, images) =>
      ipcRenderer.invoke(CHANNELS.chatsSubmitPrompt, { text, images }),
    onSubmitPrompt: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: {
          text: string
          images?: Array<{ id: string; dataUrl: string; mediaType: string; name: string }>
        }
      ): void => callback(payload)
      ipcRenderer.on(CHANNELS.chatsSubmitPrompt, handler)
      return () => ipcRenderer.removeListener(CHANNELS.chatsSubmitPrompt, handler)
    },
    onTurnState: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: { sessionId: string; state: 'thinking' | 'speaking' | 'idle' }
      ): void => callback(payload)
      ipcRenderer.on(CHANNELS.chatTurnState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.chatTurnState, handler)
    },
    setTurnState: (sessionId, state) =>
      ipcRenderer.invoke(CHANNELS.chatsSetTurnState, { sessionId, state })
  },
  projects: {
    listOrder: () => ipcRenderer.invoke(CHANNELS.projectsListOrder),
    reorder: (paths) => ipcRenderer.invoke(CHANNELS.projectsReorder, paths)
  },
  messages: {
    list: (chatId) => ipcRenderer.invoke(CHANNELS.messagesList, chatId),
    add: (input) => ipcRenderer.invoke(CHANNELS.messagesAdd, input),
    onUpdated: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: MessagesUpdated): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.messagesUpdated, handler)
      return () => ipcRenderer.removeListener(CHANNELS.messagesUpdated, handler)
    }
  },
  captureScreen: () => ipcRenderer.invoke(CHANNELS.captureScreen),
  toggleOverlay: (forceOpen) => ipcRenderer.invoke(CHANNELS.toggleOverlay, forceOpen),
  showMainWindow: (sessionId) => ipcRenderer.invoke(CHANNELS.showMainWindow, sessionId),
  windowMove: (dx, dy) => ipcRenderer.invoke(CHANNELS.windowMove, dx, dy),
  windowResize: (width, height) => ipcRenderer.invoke(CHANNELS.windowResize, width, height),
  windowMinimize: () => ipcRenderer.invoke(CHANNELS.windowMinimize),
  windowMaximize: () => ipcRenderer.invoke(CHANNELS.windowMaximize),
  windowClose: () => ipcRenderer.invoke(CHANNELS.windowClose),
  windowIsMaximized: () => ipcRenderer.invoke(CHANNELS.windowIsMaximized),
  integrations: {
    list: () => ipcRenderer.invoke(CHANNELS.integrationsList),
    setEnabled: (id, enabled) => ipcRenderer.invoke(CHANNELS.integrationsSetEnabled, id, enabled)
  },
  catalog: {
    search: (kind, query, cursor) =>
      ipcRenderer.invoke(CHANNELS.catalogSearch, kind, query, cursor),
    skillDetail: (id) => ipcRenderer.invoke(CHANNELS.catalogSkillDetail, id),
    installSkill: (id, reviewId) => ipcRenderer.invoke(CHANNELS.catalogInstallSkill, id, reviewId),
    mcpSetup: (id) => ipcRenderer.invoke(CHANNELS.catalogMcpSetup, id),
    installMcp: (input) => ipcRenderer.invoke(CHANNELS.catalogInstallMcp, input)
  },
  mcpTunnel: {
    status: () => ipcRenderer.invoke(CHANNELS.tunnelStatus),
    start: () => ipcRenderer.invoke(CHANNELS.tunnelStart),
    stop: () => ipcRenderer.invoke(CHANNELS.tunnelStop),
    copyToken: () => ipcRenderer.invoke(CHANNELS.tunnelCopy),
    onState: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: McpTunnelState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.tunnelState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.tunnelState, handler)
    }
  },
  mcp: {
    list: () => ipcRenderer.invoke(CHANNELS.mcpList),
    upsert: (input) => ipcRenderer.invoke(CHANNELS.mcpUpsert, input),
    remove: (id) => ipcRenderer.invoke(CHANNELS.mcpRemove, id),
    setEnabled: (id, enabled) => ipcRenderer.invoke(CHANNELS.mcpSetEnabled, id, enabled),
    reconnect: (id, login) => ipcRenderer.invoke(CHANNELS.mcpReconnect, id, login),
    setupWindowsMcp: () => ipcRenderer.invoke(CHANNELS.mcpSetupWindowsMcp),
    setupScreenhand: () => ipcRenderer.invoke(CHANNELS.mcpSetupScreenhand)
  },
  skills: {
    readRaw: (name, cwd) => ipcRenderer.invoke(CHANNELS.skillsReadRaw, name, cwd),
    saveRaw: (input, cwd) => ipcRenderer.invoke(CHANNELS.skillsSaveRaw, input, cwd),
    list: (cwd) => ipcRenderer.invoke(CHANNELS.skillsList, cwd),
    refresh: (cwd) => ipcRenderer.invoke(CHANNELS.skillsRefresh, cwd),
    read: (name, cwd) => ipcRenderer.invoke(CHANNELS.skillsRead, name, cwd),
    create: (input, cwd) => ipcRenderer.invoke(CHANNELS.skillsCreate, input, cwd),
    update: (input, cwd) => ipcRenderer.invoke(CHANNELS.skillsUpdate, input, cwd),
    remove: (name, cwd) => ipcRenderer.invoke(CHANNELS.skillsRemove, name, cwd),
    install: (source, cwd) => ipcRenderer.invoke(CHANNELS.skillsInstall, source, cwd)
  },
  prompts: {
    list: () => ipcRenderer.invoke(CHANNELS.promptsList),
    create: (name, content) => ipcRenderer.invoke(CHANNELS.promptsCreate, name, content),
    update: (id, name, content) => ipcRenderer.invoke(CHANNELS.promptsUpdate, id, name, content),
    remove: (id) => ipcRenderer.invoke(CHANNELS.promptsRemove, id)
  },
  background: {
    listCustom: () => ipcRenderer.invoke(CHANNELS.backgroundListCustom),
    applyCustom: (id) => ipcRenderer.invoke(CHANNELS.backgroundApplyCustom, id),
    deleteCustom: (id) => ipcRenderer.invoke(CHANNELS.backgroundDeleteCustom, id),
    renameCustom: (id, title) => ipcRenderer.invoke(CHANNELS.backgroundRenameCustom, id, title),
    thumbnail: (id, sha256) => ipcRenderer.invoke(CHANNELS.backgroundThumbnail, id, sha256),
    preview: (id) => ipcRenderer.invoke(CHANNELS.backgroundPreview, id),
    previewCustom: (id) => ipcRenderer.invoke(CHANNELS.backgroundPreviewCustom, id),
    search: (input) => ipcRenderer.invoke(CHANNELS.backgroundSearch, input),
    applyCatalog: (id) => ipcRenderer.invoke(CHANNELS.backgroundApplyCatalog, id),
    submit: (input) => ipcRenderer.invoke(CHANNELS.backgroundSubmit, input),
    get: () => ipcRenderer.invoke(CHANNELS.backgroundGet),
    choose: () => ipcRenderer.invoke(CHANNELS.backgroundChoose),
    remove: () => ipcRenderer.invoke(CHANNELS.backgroundRemove),
    update: (settings) => ipcRenderer.invoke(CHANNELS.backgroundUpdate, settings),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: BackgroundState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.backgroundChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.backgroundChanged, handler)
    }
  },
  themes: {
    list: () => ipcRenderer.invoke(CHANNELS.themesList),
    refresh: () => ipcRenderer.invoke(CHANNELS.themesRefresh),
    read: (id) => ipcRenderer.invoke(CHANNELS.themesRead, id),
    resolve: (id) => ipcRenderer.invoke(CHANNELS.themesResolve, id),
    save: (id, source) => ipcRenderer.invoke(CHANNELS.themesSave, id, source),
    create: (input) => ipcRenderer.invoke(CHANNELS.themesCreate, input),
    remove: (id) => ipcRenderer.invoke(CHANNELS.themesRemove, id),
    reveal: (id) => ipcRenderer.invoke(CHANNELS.themesReveal, id),
    setActive: (id) => ipcRenderer.invoke(CHANNELS.themesSetActive, id),
    onChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, theme: ResolvedTheme): void =>
        callback(theme)
      ipcRenderer.on(CHANNELS.themesChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.themesChanged, handler)
    }
  },
  system: {
    getVersions: () => ipcRenderer.invoke(CHANNELS.systemGetVersions),
    openExternal: (url) => ipcRenderer.invoke(CHANNELS.systemOpenExternal, url),
    openMicrophoneSettings: () => ipcRenderer.invoke(CHANNELS.systemOpenMicrophoneSettings)
  },
  tts: {
    getStatus: () => ipcRenderer.invoke(CHANNELS.ttsGetStatus),
    install: () => ipcRenderer.invoke(CHANNELS.ttsInstallDependencies),
    startServer: () => ipcRenderer.invoke(CHANNELS.ttsStartServer),
    stopServer: () => ipcRenderer.invoke(CHANNELS.ttsStopServer),
    getServerLogs: () => ipcRenderer.invoke(CHANNELS.ttsGetServerLogs),
    clearServerLogs: () => ipcRenderer.invoke(CHANNELS.ttsClearServerLogs),
    getModels: () => ipcRenderer.invoke(CHANNELS.ttsGetModels),
    openModelsFolder: () => ipcRenderer.invoke(CHANNELS.ttsOpenModelsFolder),
    onInstallProgress: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, chunk: string): void => callback(chunk)
      ipcRenderer.on(CHANNELS.ttsInstallProgress, handler)
      return () => ipcRenderer.removeListener(CHANNELS.ttsInstallProgress, handler)
    },
    onServerLog: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, chunk: string): void => callback(chunk)
      ipcRenderer.on(CHANNELS.ttsServerLog, handler)
      return () => ipcRenderer.removeListener(CHANNELS.ttsServerLog, handler)
    },
    onSpeakingState: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        state: { speaking: boolean; text?: string }
      ): void => callback(state)
      ipcRenderer.on(CHANNELS.ttsSpeakingState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.ttsSpeakingState, handler)
    },
    testVoice: (text) => ipcRenderer.invoke(CHANNELS.ttsTestVoice, text),
    onPlayAudio: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: { id: string; audioBase64: string; format: string; text?: string }
      ): void => callback(payload)
      ipcRenderer.on(CHANNELS.ttsPlayAudio, handler)
      return () => ipcRenderer.removeListener(CHANNELS.ttsPlayAudio, handler)
    },
    onStopAudio: (callback) => {
      const handler = (): void => callback()
      ipcRenderer.on(CHANNELS.ttsStopAudio, handler)
      return () => ipcRenderer.removeListener(CHANNELS.ttsStopAudio, handler)
    },
    notifyAudioReady: (id, duration) => ipcRenderer.invoke(CHANNELS.ttsAudioReady, id, duration),
    notifyAudioEnded: (id) => ipcRenderer.invoke(CHANNELS.ttsAudioEnded, id)
  },
  vtuber: {
    openWindow: () => ipcRenderer.invoke(CHANNELS.vtuberOpenWindow),
    closeWindow: () => ipcRenderer.invoke(CHANNELS.vtuberCloseWindow),
    getHeadpatAudio: () => ipcRenderer.invoke(CHANNELS.vtuberGetHeadpatAudio),
    getChestAudio: () => ipcRenderer.invoke(CHANNELS.vtuberGetChestAudio)
  },
  screen: {
    getCursorPosition: () => ipcRenderer.invoke(CHANNELS.screenGetCursorPosition),
    startCursorTracking: () => ipcRenderer.invoke(CHANNELS.screenStartCursorTracking),
    stopCursorTracking: () => ipcRenderer.invoke(CHANNELS.screenStopCursorTracking),
    onCursorPosition: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, pt: { x: number; y: number }): void =>
        callback(pt)
      ipcRenderer.on(CHANNELS.screenCursorPosition, handler)
      return () => ipcRenderer.removeListener(CHANNELS.screenCursorPosition, handler)
    }
  },
  clipboard: {
    hasContent: () => ipcRenderer.invoke(CHANNELS.clipboardHasContent),
    exec: (action, linkUrl) => ipcRenderer.invoke(CHANNELS.clipboardExec, action, linkUrl),
    writeText: (text) => ipcRenderer.invoke(CHANNELS.clipboardWriteText, text),
    writeImage: (dataUrl) => ipcRenderer.invoke(CHANNELS.clipboardWriteImage, dataUrl)
  },
  updates: {
    check: () => ipcRenderer.invoke(CHANNELS.updateCheck),
    install: () => ipcRenderer.invoke(CHANNELS.updateInstall),
    getState: () => ipcRenderer.invoke(CHANNELS.updateGetState),
    onStatus: (callback) => {
      const handler = (_e: Electron.IpcRendererEvent, s: UpdateState): void => callback(s)
      ipcRenderer.on(CHANNELS.updateStatus, handler)
      return () => ipcRenderer.removeListener(CHANNELS.updateStatus, handler)
    }
  },
  copilot: {
    needsReauthentication: (connectionId) =>
      ipcRenderer.invoke(CHANNELS.copilotNeedsReauthentication, connectionId),
    start: () => ipcRenderer.invoke(CHANNELS.copilotStart),
    poll: (deviceCode, interval, connectionId) =>
      ipcRenderer.invoke(CHANNELS.copilotPoll, deviceCode, interval, connectionId)
  },
  cliproxy: {
    status: () => ipcRenderer.invoke(CHANNELS.cliproxyStatus),
    login: (providerId, connectionId) =>
      ipcRenderer.invoke(CHANNELS.cliproxyLogin, providerId, connectionId),
    signOut: (providerId, file) => ipcRenderer.invoke(CHANNELS.cliproxySignOut, providerId, file),
    stop: () => ipcRenderer.invoke(CHANNELS.cliproxyStop),
    quota: (connectionId, force) => ipcRenderer.invoke(CHANNELS.cliproxyQuota, connectionId, force),
    installFromFile: () => ipcRenderer.invoke(CHANNELS.cliproxyInstallFile),
    onState: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: CliProxyState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.cliproxyState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.cliproxyState, handler)
    }
  },
  dialog: {
    openWorkspace: () => ipcRenderer.invoke(CHANNELS.dialogOpenWorkspace),
    openFiles: (options) => ipcRenderer.invoke(CHANNELS.dialogOpenFiles, options),
    openFolders: (options) => ipcRenderer.invoke(CHANNELS.dialogOpenFolders, options),
    pickWorktreeRoot: () => ipcRenderer.invoke(CHANNELS.dialogPickWorktreeRoot)
  },
  config: {
    export: () => ipcRenderer.invoke(CHANNELS.configExport),
    import: () => ipcRenderer.invoke(CHANNELS.configImport)
  },
  workspace: {
    preview: (sessionId, rootId, file) =>
      ipcRenderer.invoke(CHANNELS.workspacePreview, sessionId, rootId, file),
    inspect: (sessionId) => ipcRenderer.invoke(CHANNELS.workspaceInspect, sessionId),
    list: (sessionId, rootId, directory) =>
      ipcRenderer.invoke(CHANNELS.workspaceList, sessionId, rootId, directory),
    read: (sessionId, rootId, file, comparison) =>
      ipcRenderer.invoke(CHANNELS.workspaceRead, sessionId, rootId, file, comparison),
    write: (sessionId, rootId, file, content, expectedRevision) =>
      ipcRenderer.invoke(
        CHANNELS.workspaceWrite,
        sessionId,
        rootId,
        file,
        content,
        expectedRevision
      ),
    confirmDiscard: (message, discard, cancel) =>
      ipcRenderer.invoke(CHANNELS.workspaceConfirmDiscard, message, discard, cancel)
  },
  tools: {
    run: (sessionId, name, input, callId) =>
      ipcRenderer.invoke(CHANNELS.toolsRun, sessionId, name, input, callId),
    cancel: (callId) => ipcRenderer.invoke(CHANNELS.toolsCancel, callId),
    input: (callId, data, sessionId) =>
      ipcRenderer.invoke(CHANNELS.toolsInput, callId, data, sessionId),
    onChunk: (handler) => {
      const fn = (_e: unknown, data: { callId: string; chunk: string }): void => handler(data)
      ipcRenderer.on(CHANNELS.toolsChunk, fn)
      return () => ipcRenderer.removeListener(CHANNELS.toolsChunk, fn)
    }
  },
  terminal: {
    open: (sessionId) => ipcRenderer.invoke(CHANNELS.terminalOpenWindow, sessionId),
    close: () => ipcRenderer.invoke(CHANNELS.terminalCloseWindow)
  },
  shell: {
    start: (sessionId, options) => ipcRenderer.invoke(CHANNELS.shellStart, sessionId, options),
    write: (sessionId, data) => ipcRenderer.invoke(CHANNELS.shellInput, sessionId, data),
    kill: (sessionId) => ipcRenderer.invoke(CHANNELS.shellKill, sessionId),
    restart: (sessionId, options) => ipcRenderer.invoke(CHANNELS.shellRestart, sessionId, options),
    getState: (sessionId) => ipcRenderer.invoke(CHANNELS.shellState, sessionId),
    list: (chatId) => ipcRenderer.invoke(CHANNELS.shellList, chatId),
    profiles: () => ipcRenderer.invoke(CHANNELS.shellProfiles),
    clear: (sessionId) => ipcRenderer.invoke(CHANNELS.shellClear, sessionId),
    resize: (sessionId, cols, rows) =>
      ipcRenderer.invoke(CHANNELS.shellResize, sessionId, cols, rows),
    pathForFile: (file) => {
      try {
        return webUtils.getPathForFile(file)
      } catch {
        return ''
      }
    },
    onOutput: (handler) => {
      const fn = (_e: unknown, data: { sessionId: string; chunk: string; seq: number }): void =>
        handler(data)
      ipcRenderer.on(CHANNELS.shellOutput, fn)
      return () => ipcRenderer.removeListener(CHANNELS.shellOutput, fn)
    },
    onExit: (handler) => {
      const fn = (_e: unknown, data: { sessionId: string; code: number | null }): void =>
        handler(data)
      ipcRenderer.on(CHANNELS.shellExit, fn)
      return () => ipcRenderer.removeListener(CHANNELS.shellExit, fn)
    },
    onTitle: (handler) => {
      const fn = (_e: unknown, data: { sessionId: string; title: string }): void => handler(data)
      ipcRenderer.on(CHANNELS.shellTitle, fn)
      return () => ipcRenderer.removeListener(CHANNELS.shellTitle, fn)
    }
  },
  queue: {
    list: (chatId) => ipcRenderer.invoke(CHANNELS.queueList, chatId),
    add: (chatId, content, images, options) =>
      ipcRenderer.invoke(CHANNELS.queueAdd, chatId, content, images, options),
    remove: (id) => ipcRenderer.invoke(CHANNELS.queueRemove, id),
    reorder: (chatId, ids) => ipcRenderer.invoke(CHANNELS.queueReorder, chatId, ids),
    update: (id, content, images) => ipcRenderer.invoke(CHANNELS.queueUpdate, id, content, images)
  },
  usage: {
    stats: () => ipcRenderer.invoke(CHANNELS.usageStats)
  },
  activity: {
    stats: () => ipcRenderer.invoke(CHANNELS.activityStats)
  },
  llm: {
    start: (input) => ipcRenderer.invoke(CHANNELS.llmStart, input),
    finish: (requestId) => ipcRenderer.invoke(CHANNELS.llmFinish, requestId),
    abort: (requestId) => ipcRenderer.invoke(CHANNELS.llmAbort, requestId),
    abortSession: (sessionId) => ipcRenderer.invoke(CHANNELS.llmAbortSession, sessionId),
    snapshot: (sessionId) => ipcRenderer.invoke(CHANNELS.llmSnapshot, sessionId),
    onDelta: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: LlmDelta): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.llmDelta, handler)
      return () => ipcRenderer.removeListener(CHANNELS.llmDelta, handler)
    }
  },
  images: {
    generate: (input) => ipcRenderer.invoke(CHANNELS.imagesGenerate, input)
  },
  subagents: {
    snapshot: (subChatId) => ipcRenderer.invoke(CHANNELS.subagentSnapshot, subChatId),
    listRunning: () => ipcRenderer.invoke(CHANNELS.subagentListRunning),
    cancel: (subChatId) => ipcRenderer.invoke(CHANNELS.subagentCancel, subChatId),
    onDelta: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: SubagentDelta): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.subagentDelta, handler)
      return () => ipcRenderer.removeListener(CHANNELS.subagentDelta, handler)
    }
  },
  models: {
    list: (providerId) => ipcRenderer.invoke(CHANNELS.modelsList, providerId),
    recent: (providerId) => ipcRenderer.invoke(CHANNELS.modelsRecent, providerId),
    hidden: () => ipcRenderer.invoke(CHANNELS.modelsHidden),
    setHidden: (providerId, model, hidden) =>
      ipcRenderer.invoke(CHANNELS.modelsSetHidden, providerId, model, hidden),
    setProviderHidden: (providerId, models) =>
      ipcRenderer.invoke(CHANNELS.modelsSetProviderHidden, providerId, models)
  },
  context: {
    compact: (chatId, providerId, model) =>
      ipcRenderer.invoke(CHANNELS.contextCompact, chatId, providerId, model),
    instructions: (cwd) => ipcRenderer.invoke(CHANNELS.contextInstructions, cwd)
  },
  browser: {
    open: (url) => ipcRenderer.invoke(CHANNELS.browserOpen, url),
    navigate: (url) => ipcRenderer.invoke(CHANNELS.browserNavigate, url),
    back: () => ipcRenderer.invoke(CHANNELS.browserBack),
    forward: () => ipcRenderer.invoke(CHANNELS.browserForward),
    reload: () => ipcRenderer.invoke(CHANNELS.browserReload),
    stop: () => ipcRenderer.invoke(CHANNELS.browserStop),
    toggleDevTools: () => ipcRenderer.invoke(CHANNELS.browserToggleDevTools),
    inspectElement: () => ipcRenderer.invoke(CHANNELS.browserInspectElement),
    newTab: (url) => ipcRenderer.invoke(CHANNELS.browserNewTab, url),
    closeTab: (id) => ipcRenderer.invoke(CHANNELS.browserCloseTab, id),
    activateTab: (id) => ipcRenderer.invoke(CHANNELS.browserActivateTab, id),
    moveTab: (id, toIndex) => ipcRenderer.invoke(CHANNELS.browserMoveTab, id, toIndex),
    setChromeHeight: (height) => ipcRenderer.invoke(CHANNELS.browserChromeHeight, height),
    getProxy: () => ipcRenderer.invoke(CHANNELS.browserProxyGet),
    setProxy: (input) => ipcRenderer.invoke(CHANNELS.browserProxySet, input),
    onProxyChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, config: BrowserProxyConfig): void =>
        callback(config)
      ipcRenderer.on(CHANNELS.browserProxyChanged, handler)
      return () => ipcRenderer.removeListener(CHANNELS.browserProxyChanged, handler)
    },
    onState: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: BrowserState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.browserState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.browserState, handler)
    },
    onTabs: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, tabs: BrowserTab[]): void =>
        callback(tabs)
      ipcRenderer.on(CHANNELS.browserTabs, handler)
      return () => ipcRenderer.removeListener(CHANNELS.browserTabs, handler)
    }
  },
  cookies: {
    list: (url) => ipcRenderer.invoke(CHANNELS.cookiesList, url),
    set: (row) => ipcRenderer.invoke(CHANNELS.cookiesSet, row),
    remove: (row) => ipcRenderer.invoke(CHANNELS.cookiesRemove, row),
    clear: (host) => ipcRenderer.invoke(CHANNELS.cookiesClear, host),
    importJson: (text) => ipcRenderer.invoke(CHANNELS.cookiesImport, text)
  },
  services: {
    list: (sessionId) => ipcRenderer.invoke(CHANNELS.servicesList, sessionId),
    output: (sessionId, id) => ipcRenderer.invoke(CHANNELS.servicesOutput, sessionId, id),
    stop: (sessionId, id) => ipcRenderer.invoke(CHANNELS.servicesStop, sessionId, id),
    restart: (sessionId, id) => ipcRenderer.invoke(CHANNELS.servicesRestart, sessionId, id),
    open: (sessionId, port) => ipcRenderer.invoke(CHANNELS.servicesOpen, sessionId, port)
  },
  git: {
    available: () => ipcRenderer.invoke(CHANNELS.gitAvailable),
    repositories: (cwd, force) => ipcRenderer.invoke(CHANNELS.gitRepositories, cwd, force),
    status: (cwd) => ipcRenderer.invoke(CHANNELS.gitStatus, cwd),
    statusMulti: (sessionId) => ipcRenderer.invoke(CHANNELS.gitStatusMulti, sessionId),
    projectRepos: (workspacePath) => ipcRenderer.invoke(CHANNELS.gitProjectRepos, workspacePath),
    branches: (cwd) => ipcRenderer.invoke(CHANNELS.gitBranches, cwd),
    worktrees: (cwd) => ipcRenderer.invoke(CHANNELS.gitWorktrees, cwd),
    createWorktree: (input) => ipcRenderer.invoke(CHANNELS.gitCreateWorktree, input),
    removeWorktree: (path, force) => ipcRenderer.invoke(CHANNELS.gitRemoveWorktree, path, force),
    renameBranch: (sessionId, to) => ipcRenderer.invoke(CHANNELS.gitRenameBranch, sessionId, to),
    pruneWorktrees: (cwd, dryRun) => ipcRenderer.invoke(CHANNELS.gitPruneWorktrees, cwd, dryRun),
    init: (cwd) => ipcRenderer.invoke(CHANNELS.gitInit, cwd),
    commit: (cwd, message, options) =>
      ipcRenderer.invoke(CHANNELS.gitCommit, cwd, message, options),
    undoLastCommit: (cwd) => ipcRenderer.invoke(CHANNELS.gitUndoLastCommit, cwd),
    createBranch: (cwd, name) => ipcRenderer.invoke(CHANNELS.gitCreateBranch, cwd, name),
    createTag: (cwd, name) => ipcRenderer.invoke(CHANNELS.gitCreateTag, cwd, name),
    stash: (cwd) => ipcRenderer.invoke(CHANNELS.gitStash, cwd),
    stashPop: (cwd) => ipcRenderer.invoke(CHANNELS.gitStashPop, cwd),
    fetch: (cwd) => ipcRenderer.invoke(CHANNELS.gitFetch, cwd),
    pull: (cwd) => ipcRenderer.invoke(CHANNELS.gitPull, cwd),
    push: (cwd) => ipcRenderer.invoke(CHANNELS.gitPush, cwd),
    logGraph: (cwd, limit) => ipcRenderer.invoke(CHANNELS.gitLogGraph, cwd, limit),
    changedFiles: (cwd) => ipcRenderer.invoke(CHANNELS.gitChangedFiles, cwd),
    commitFiles: (cwd, sha) => ipcRenderer.invoke(CHANNELS.gitCommitFiles, cwd, sha),
    fileDiff: (cwd, filePath, sha) => ipcRenderer.invoke(CHANNELS.gitFileDiff, cwd, filePath, sha),
    publish: (cwd, remoteUrl) => ipcRenderer.invoke(CHANNELS.gitPublish, cwd, remoteUrl),
    createAndPublishGitHub: (cwd, input) =>
      ipcRenderer.invoke(CHANNELS.gitCreateAndPublish, cwd, input),
    revertFile: (cwd, filePath) => ipcRenderer.invoke(CHANNELS.gitRevertFile, cwd, filePath),
    revertAll: (cwd) => ipcRenderer.invoke(CHANNELS.gitRevertAll, cwd),
    stageFile: (cwd, filePath) => ipcRenderer.invoke(CHANNELS.gitStageFile, cwd, filePath),
    unstageFile: (cwd, filePath) => ipcRenderer.invoke(CHANNELS.gitUnstageFile, cwd, filePath),
    stageAll: (cwd) => ipcRenderer.invoke(CHANNELS.gitStageAll, cwd),
    resolveConflict: (cwd, filePath, content) =>
      ipcRenderer.invoke(CHANNELS.gitResolveConflict, cwd, filePath, content),
    abortMerge: (cwd) => ipcRenderer.invoke(CHANNELS.gitAbortMerge, cwd),
    isMerging: (cwd) => ipcRenderer.invoke(CHANNELS.gitIsMerging, cwd),
    isRebasing: (cwd) => ipcRenderer.invoke(CHANNELS.gitIsRebasing, cwd),
    commandLog: (cwd) => ipcRenderer.invoke(CHANNELS.gitCommandLog, cwd),
    repositoryAction: (cwd, action) => ipcRenderer.invoke(CHANNELS.gitRepositoryAction, cwd, action)
  },
  forge: {
    status: (cwd, force) => ipcRenderer.invoke(CHANNELS.forgeStatus, cwd, force),
    push: (cwd) => ipcRenderer.invoke(CHANNELS.forgePush, cwd),
    pull: (cwd) => ipcRenderer.invoke(CHANNELS.forgePull, cwd),
    reset: (cwd) => ipcRenderer.invoke(CHANNELS.forgeReset, cwd),
    pullMulti: (sessionId) => ipcRenderer.invoke(CHANNELS.forgePullMulti, sessionId),
    resetMulti: (sessionId) => ipcRenderer.invoke(CHANNELS.forgeResetMulti, sessionId),
    pushMulti: (sessionId) => ipcRenderer.invoke(CHANNELS.forgePushMulti, sessionId),
    createUrl: (cwd) => ipcRenderer.invoke(CHANNELS.forgeCreateUrl, cwd),
    listHosts: () => ipcRenderer.invoke(CHANNELS.forgeListHosts),
    setHostKind: (host, kind) => ipcRenderer.invoke(CHANNELS.forgeSetHostKind, host, kind)
  },
  remote: {
    revokeDevice: (id) => ipcRenderer.invoke(CHANNELS.remoteRevokeDevice, id),
    start: (input) => ipcRenderer.invoke(CHANNELS.remoteStart, input),
    stop: () => ipcRenderer.invoke(CHANNELS.remoteStop),
    status: () => ipcRenderer.invoke(CHANNELS.remoteStatus),
    onState: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: RemoteState): void =>
        callback(state)
      ipcRenderer.on(CHANNELS.remoteState, handler)
      return () => ipcRenderer.removeListener(CHANNELS.remoteState, handler)
    },
    onDelta: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: RemoteDelta): void =>
        callback(payload)
      ipcRenderer.on(CHANNELS.remoteDelta, handler)
      return () => ipcRenderer.removeListener(CHANNELS.remoteDelta, handler)
    }
  }
}

// With context isolation on (the secure default) we expose the bridge through
// the contextBridge. The `else` branch is only a fallback for sandbox-off dev.
if (process.argv.includes('--narrete-overlay')) {
  exposeNarrete()
} else if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('roxy', roxy)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (defined in index.d.ts)
  window.electron = electronAPI
  // @ts-ignore (defined in index.d.ts)
  window.roxy = roxy
}
