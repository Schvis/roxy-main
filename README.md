<p align="center">
  <a href="https://roxy.gg">
    <img src="roxy.png" alt="Roxy" width="640" />
  </a>
</p>

<p align="center">
  <strong>Languages:</strong>
  <a href="README.md">English</a> ·
  <a href="README.zh.md">简体中文</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.ja.md">日本語</a>
  <br />
  <a href="#translations">Contribute in your language</a>
</p>

# Roxy

> An open-source AI coding agent for engineers — built as a cross-platform desktop app.

This project is a fork of [Roxy](https://github.com/roxy-gg/roxy), which is based on [opencode](https://github.com/sst/opencode).

**Download:** [https://roxy.gg](https://roxy.gg)

Roxy is an [Electron](https://www.electronjs.org/) application written in **TypeScript** with a
**React** renderer. It ships a full agent **harness** in the main process: a provider-agnostic
tool-calling loop, per-model tuned system prompts, Plan/Build agents and subagents, disk-backed
context management, and integrations for MCP servers, language-server diagnostics, and `SKILL.md`
skills.

Beyond the agent harness, Roxy integrates a built-in IDE with Git conflict resolution, an interactive
Live2D companion with local GPU-accelerated RVC voice synthesis, a Remote Workspace relay for mobile
control, persistent scheduled bots, and native terminals.

## Key Features

- **Agent Harness** — Provider-agnostic tool execution loop with Plan (read-only) and Build modes, subagent delegation, automated context compaction, and large tool output disk-spilling.
- **Multi-Provider & Custom Endpoints** — Native support for OpenAI, Copilot (with automatic token refresh), Anthropic, Google Gemini via Vercel AI SDK, local models, and custom image generation endpoints. Connected ChatGPT/Codex accounts show remaining quota and reset times in Settings → Providers; the chat header shows the tightest remaining limit, with details and manual refresh on click. Quota refreshes every five minutes while visible; unavailable usage is shown explicitly.
- **Integrated IDE & Git Operations** — Built-in code editor with syntax highlighting (Shiki), line diff decorations, visual merge conflict solver, interactive git commit graph, and multi-repo workspace management.
- **Embedded Terminal** — Hardware-accelerated terminal emulator powered by `@xterm/xterm` and `node-pty` supporting persistent shell sessions, standalone popouts, and command history.
- **Persistent Bots** — Top-level bot chats with saved roles, explicit project-session handoffs, message queues, and interval or cron schedules. Bots run through the desktop harness while Roxy is running; see [Bots](BOTS.md).
- **Live2D Companion & Voice Synthesis** — Interactive Roxy Migurdia Live2D avatar with animated expressions and reactions (headpat/chest interactions), coupled with offline GPU-accelerated RVC (Retrieval-based Voice Conversion) v2 TTS, sherpa-onnx STT voice input, or Fish Audio cloud voice.
- **Remote Workspace & Mobile Relay** — Pair with a phone or tablet via QR code and PIN without routing code through third parties; defaults to `https://roxy.schvis.com` (configurable via `ROXY_REMOTE_BASE`), with support for a standalone self-hosted Next.js App Router relay server in `remote-server/` (uncommitted / git-ignored).
- **Ecosystem & Extensibility** — Model Context Protocol (MCP) client + Windows MCP, Language Server Protocol (LSP) diagnostics feedback, `SKILL.md` skill runner, persistent Chromium browser automation, and Discord Rich Presence.
- **Full Internationalization** — Complete UI localization across 10 languages (Arabic, German, English, Spanish, French, Hindi, Japanese, Portuguese, Russian, Chinese) synchronized via automated tooling.
- **Desktop Notifications** — Native OS toasts when Roxy is unfocused and an agent finishes, asks for input, hits an error, or a running command needs confirmation. Click a toast to open its session. Enabled by default; toggle **Desktop toast notifications** in Settings → General → Notifications. Preference persists across restarts. Windows uses **Roxy** as the sender in development/preview runs; installed builds use the registered Roxy app identity. OS notification settings can suppress delivery.

## Tech stack

| Layer                 | Choice                                                         |
| --------------------- | -------------------------------------------------------------- |
| Desktop               | Electron 33                                                    |
| Build tool            | electron-vite (Vite 5)                                         |
| UI                    | React 18 + TypeScript                                          |
| Styling               | Tailwind CSS v4                                                |
| Tool-calling & Models | Vercel AI SDK (Anthropic, Google) + native OpenAI, Copilot SSE |
| Terminal              | @xterm/xterm 6 + node-pty                                      |
| Code & Diff Viewers   | Shiki + diff                                                   |
| Integrations          | Model Context Protocol (MCP) SDK, LSP, Discord RPC             |
| Voice Engine          | Local RVC v2 (PyTorch/CUDA) + sherpa-onnx + Fish Audio API     |
| Companion             | Live2D Cubism Core                                             |
| Storage               | better-sqlite3                                                 |
| Packaging             | electron-builder                                               |
| Localization          | i18next + react-i18next (10 locales)                           |
| Formatting            | Prettier                                                       |

## Project structure

```
roxy/
├── build/                  # Packaging resources (icons, entitlements)
├── remote-server/          # Standalone Next.js relay & mobile client (git-ignored, not in repo commits)
├── resources/              # Static assets bundled with the app
│   ├── models/live2d/      # Live2D Cubism companion avatar assets
│   ├── prompts/            # Tuned per-model + agent system prompts (inlined via ?raw)
│   └── voicelines/         # Interactive companion audio voice triggers
├── RoxyMigurdia/           # RVC voice model checkpoints (.pth) and feature indices (.index)
├── script/                 # Setup scripts, TTS/STT daemons, i18n translation & packaging
│   ├── rvc_tts_server.py   # Local GPU RVC TTS inference daemon (port 5050)
│   ├── setup_tts_env.py    # Automated Python environment and CUDA dependency installer
│   ├── i18n-sync.mjs       # Catalog synchronizer for default.json
│   └── i18n-translate.mjs  # Machine translation runner via OpenRouter
├── src/
│   ├── main/               # Electron main process (Node.js)
│   │   ├── index.ts        # App lifecycle, window creation, service startup
│   │   ├── harness/        # Agent turn loop and tool dispatch
│   │   ├── services/       # Providers, bots, browser, remote workspace, voice, MCP and LSP
│   │   ├── db/             # better-sqlite3 store: schema, migrations, repository layer
│   │   └── ipc/            # ipcMain handlers wiring renderer to harness and services
│   ├── preload/            # Secure bridge between main and renderer (window.api)
│   ├── renderer/           # React app (Chromium): routes, components, store
│   │   └── src/
│   │       ├── components/ # ChatView, FileEditor, GitActionsView, Live2dCanvas, McpServers, …
│   │       └── locales/    # Source of truth default.json and 10 language catalogs
│   └── shared/             # Pure, cross-process modules: tools, agents, prompt/prompt-text,
│                           #   providers, context, tool-history, mcp, lsp, skills, types
├── test/                   # Smoke test suites (Electron app, shared Node, store, i18n, canvas)
├── electron.vite.config.ts # Main / preload / renderer build config
└── electron-builder.yml    # Distribution packaging config
```

## Getting started

### Prerequisites

- **Node.js** >= 20
- **Python** >= 3.10 (optional, required for local RVC voice synthesis and local STT)
- **NVIDIA GPU with CUDA** (recommended for local voice conversion; CPU mode supported)

### Install & Run Desktop App

Native dependency builds require Python 3.11 (electron-builder's node-gyp 9
still uses `distutils`) and a platform C/C++ toolchain: Visual Studio C++ Build
Tools on Windows, Xcode Command Line Tools on macOS, or `build-essential` on
Debian/Ubuntu. If multiple Python versions are installed, set
`npm_config_python` to the Python 3.11 executable before installing.
On Debian/Ubuntu, also install the input-hook development libraries:

```bash
sudo apt-get install libx11-dev libxtst-dev libxrandr-dev libxt-dev
```

```bash
# Install dependencies
npm install

# Run in development (hot reload)
npm run dev
```

### Voice Engine Setup (Optional)

Roxy can speak responses using a local RVC voice conversion model:

```bash
# 1. Install Python audio dependencies, PyTorch CUDA, and RVC
python script/setup_tts_env.py

# 2. Start the local RVC TTS daemon (listens on http://127.0.0.1:5050)
npm run tts:server
```

You can also enable **Fish Audio API** under Settings for cloud-based voice synthesis without local GPU requirements. Fish Audio speaks plain response text without added emotion tags or emotion-specific prompt instructions.

## MCP Tunnel

Open **Settings > Add-ons > MCP Tunnel** and click **Start Tunnel**. Add the copied URL as a
Streamable HTTP server in your MCP client. Select bearer authentication and use
**Copy token** for the secret. For clients with custom headers, use
`Authorization: Bearer <token>`. Never put it in the URL or a prompt. OAuth-only
connectors and legacy SSE clients are not supported.

Starting grants remote control. Tools for reading all projects and private bot chats include `project_list`,
`repo_search`, `repo_list`, `repo_status`, `session_list`, `bot_list`, `queue_list`
and `chat_read`. Chat text and queued prompts
may contain sensitive information. Only share with a trusted client. The relay
terminates TLS and processes requests and replies; this is not end-to-end encryption.

The same connection immediately enables `session_create`,
`session_rename`, `bot_create`, `chat_send`, `chat_queue`, `queue_manage` and
`chat_stop`. Treat this as granting
access to your machine: prompts run with the target agent's permissions and can
use paid services. Pass a session ID or a bot's `chatId` to `chat_send`, then poll
`chat_read` for progress. Sending resumes a paused queue. A timeout does not mean
a prompt failed; check before retrying.

For example, ask a connected client: "Start a session in Security UX to fix the
empty search state. Queue a follow-up to run the tests, then summarize the changes."

1. `repo_search` finds registered projects and direct repository children of
   multi-repo folders. `session_create` accepts a unique case-insensitive folder
   name or exact path, an optional title and an optional initial prompt. Ambiguous
   names require a path. A selected child becomes its own sidebar project.
2. Pass the returned `chatId` to `chat_queue` with `prompts` in order (1-10 per
   call). Work starts when idle. `notBefore` can delay a batch until a Unix
   timestamp in milliseconds. A delayed user prompt also holds later user prompts.
3. `queue_list` shows IDs, previews and wait reasons. `queue_manage` can `edit`
   or `cancel` a waiting user prompt by `queueId`, or `resume` a stopped queue.
   Unlike `chat_send`, `chat_queue` respects a pause. Each prompt is a separate
   turn, not conditional on success of the previous one. Use `chat_read` for replies.

There is no expiry. The desktop reconnects after network interruptions and relay
restarts. While Roxy is closed or asleep, requests cannot reach it. On a stable
relay with OS secure storage, reopening Roxy restores the same URL and token.
Temporary Cloudflare previews and devices without secure storage keep credentials
in memory only. Credentials are never restored to a different relay origin.
**Stop Tunnel** cancels retries, disconnects and deletes saved credentials. Already
accepted work can continue. Starting again issues a new URL and token.
No local port or separate tunnel program is needed. The default relay is
`https://roxy.gg`; set `ROXY_MCP_RELAY` to a trusted HTTPS origin (no path)
or a loopback development server to override MCP without rerouting phone sharing.

### Public preview before deployment

Install dependencies in both repositories (`ROXY_GG_DIR` defaults to `../roxy.gg`),
run `npm run build` in Roxy, and make `cloudflared` available on PATH or set
`CLOUDFLARED_BIN` to its executable. Quit other copies using the same Roxy profile
before launching the interactive preview.

- `npm run mcp:preview` starts an MCP-only loopback listener on port 3118, creates
  a temporary Cloudflare Quick Tunnel, waits for public DNS and launches the built
  desktop. Use **Settings > Add-ons > MCP Tunnel > Start Tunnel** to share. Stop revokes desktop
  access; quit the app to close the preview relay. Cloudflare terminates TLS.
  Quick Tunnels are for testing, not a stable production URL.
- `npm run smoke:mcp-tunnel` tests the full path on loopback by default. Set
  `ROXY_TEST_MCP_RELAY` to a trusted deployed HTTPS origin to test that relay.
- `npm run smoke:mcp-public` runs the same test through a fresh Cloudflare URL.
  `npm run smoke:mcp-public-ui` tests the built app's buttons over that public path.
  Both use temporary profiles, not the user's database. The agent test stubs the
  model response; no real model key or paid request is needed.

## Useful scripts

| Script                             | Description                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                      | Start desktop application with hot reload                                   |
| `npm run build`                    | Type-check and compile main, preload, and renderer                          |
| `npm run typecheck`                | Type-check both Node (`tsconfig.node.json`) and Web (`tsconfig.web.json`)   |
| `npm run start`                    | Preview production build                                                    |
| `npm run tts:server`               | Start the local RVC TTS Python voice server                                 |
| `npm run smoke`                    | Run shared, i18n, store, multirepo, live, cookies, browser proxy, app tests |
| `npm run smoke:bots`               | Run bot scheduling, handoff, and Electron runtime tests                     |
| `npm run smoke:agent-file-changes` | Check agent file-change tracking                                            |
| `npm run smoke:shared`             | Run fast Node-only shared module smoke tests                                |
| `npm run smoke:store`              | Verify database schema and migration guards                                 |
| `npm run smoke:i18n`               | Verify translation catalogs against `default.json` schema                   |
| `npm run i18n`                     | Report translation completion status across all 10 locales                  |
| `npm run i18n:sync`                | Synchronize translation catalog keys with `default.json`                    |
| `npm run i18n:translate`           | Translate missing keys using OpenRouter                                     |
| `npm run format`                   | Format code with Prettier                                                   |
| `npm run format:check`             | Check code formatting                                                       |
| `npm run build:win`                | Build Windows executable / installer                                        |
| `npm run build:mac`                | Build macOS application bundle                                              |
| `npm run build:linux`              | Build Linux distribution packages (AppImage, deb)                           |

### CLIProxyAPI packaging

Packaging embeds CLIProxyAPI from its latest GitHub release. Set `CLIPROXY_VERSION` to pin a
specific version; release CI resolves it once for all platforms. Archives must match GitHub's
published SHA-256 digest, falling back to `checksums.txt` only when no valid digest is available.
Downloads retry network errors, HTTP 408/429, and HTTP 5xx up to four attempts with exponential
backoff. Missing checksums or integrity mismatches still fail packaging.

Run `npm run smoke:bundle-cliproxy` for offline packaging regression tests.

## Architecture notes

- **Context isolation is enabled** and `nodeIntegration` is off. The renderer talks to the main
  process only through the typed `window.api` bridge defined in [`src/preload`](src/preload/index.ts).
- IPC handlers live in [`src/main/ipc`](src/main/ipc/index.ts). Add a new renderer-facing capability
  by registering an `ipcMain.handle(...)` there and exposing a matching method in the preload bridge.

### Agent harness

The main process runs a single provider-agnostic agent loop; the renderer only streams events.

- **Tool loop** — [`src/main/harness/agent.ts`](src/main/harness/agent.ts) owns the turn loop, the
  tool JSON-schemas (`BASE_SCHEMAS`), context trimming, and subagent dispatch.
  [`tools.ts`](src/main/harness/tools.ts) is the authoritative `runTool` dispatcher. The user-facing
  catalog in [`src/shared/tools.ts`](src/shared/tools.ts) mirrors it (the "Skills & Tools" page) and
  is guarded against drift by the shared smoke suite.
- **Interactive tools** — `ask_user({ questions: [{ question, header?, options? }] })` pauses the
  tool loop until the existing question popup submits all answers through `tools.input` IPC.
  Stop/cancel resolves the pending call; sibling calls in the same batch are deferred until the
  model reads the answers. Options use `{ label, description? }`; custom answers are supported.
  `update_plan({ plan: [{ step, status }], explanation? })` replaces the session's SQLite-backed
  checklist (`pending`, `in_progress`, `completed`; at most one active step, empty array clears).
  Structured plans are authoritative; legacy question tags and explicit visible prose plans remain display fallbacks. Private reasoning and unintroduced bullet lists never create plans.
  Force-send during work preserves the canonical plan across interruption and reload; the model keeps/updates it for a continuation or explicitly clears/replaces it for a task switch. Delivery context is persisted, not inferred from English keywords. API callers can set `requestKind: 'new'` to force an immediate reset even while working. A natural-language task switch during force-send is interpreted by the model, not deterministically by the client.
  Each ordinary new request clears the canonical plan when it starts (queued requests wait for admission), even if no new plan is published. Empty resets survive reload and suppress historical tool/prose plans; internal handoffs and question/tool answers keep the current request's plan.
  Tool descriptions define the interaction contract. Agents with `update_plan` also receive brief guidance to publish a plan before substantive multi-step work and update it as steps change, overriding stale model-family TodoWrite/markdown conventions. Simple questions and trivial tasks need no plan; long planning/question prompt blocks are not injected.
  Run `npm run smoke:interactions` for validation, blocking/answer/cancellation, and plan-state regressions.
- **Providers** — the hand-rolled OpenAI/Copilot SSE path (with Copilot's short-lived-token refresh)
  lives in [`services/llm.ts`](src/main/services/llm.ts); Anthropic + Google route through the Vercel
  AI SDK in [`services/aisdk.ts`](src/main/services/aisdk.ts) so every family gets tool-calling.
- **Prompts & agents** — tuned per-model prompts are selected in
  [`src/shared/prompt.ts`](src/shared/prompt.ts) and inlined from `resources/prompts/*.txt` via `?raw`
  in [`prompt-text.ts`](src/shared/prompt-text.ts). Plan/Build agents + subagents are defined in
  [`src/shared/agents.ts`](src/shared/agents.ts); an agent's `tools` allowlist and `promptFile` are
  what make Plan genuinely read-only.
- **Context management** — overflow is measured against the model's real limit
  ([`src/shared/context.ts`](src/shared/context.ts)); large tool outputs spill to disk with a preview
  pointer ([`services/tool-output-store.ts`](src/main/services/tool-output-store.ts)); older turns are
  summarized by [`services/compaction.ts`](src/main/services/compaction.ts).
- **Ecosystem** — external tool servers via the MCP client
  ([`services/mcp.ts`](src/main/services/mcp.ts)), language-server diagnostics fed back after edits
  ([`services/lsp.ts`](src/main/services/lsp.ts)), and on-demand `SKILL.md` skills
  ([`services/skills.ts`](src/main/services/skills.ts)). The persistent browser toolset
  ([`services/browser.ts`](src/main/services/browser.ts)) and [bots](BOTS.md)
  ([`services/automation.ts`](src/main/services/automation.ts)) use the same harness.

### Integrated IDE & Git Workflow

- **Sidebar Tools** — File explorer, file search, and Git workflow open in an independent
  panel beside the main sidebar, leaving the session list visible. Explorer and search are
  available only in IDE mode; Git is available in either mode. Click the active tool again
  or use the panel's close button to dismiss it. Tool icons remain accessible when the
  sidebar is collapsed, and opening a tool preserves that collapsed state.

- **Changed Files Badge** — Chat shows a compact badge with the changed-file count and
  total added/deleted lines. Click it to select a file from the popup, or keep/undo changes.
  Write/edit snapshots (including large files), manual `!` tool results, and foreground
  shell file changes are retained in the transcript, so the badge survives reopening a
  session. Shell observation compares actual files before/after a command, not Git HEAD,
  preserving pre-existing edits as the baseline; even failed commands can change files.
  It observes UTF-8 text up to 100 KB/file, 2,000 files and 8 MB per snapshot, excluding
  symlinks, binaries, `.git`, `node_modules`, `dist`, and `out`. Background processes,
  external editors and MCP tools are not attributed to a shell call; concurrent changes
  in the same workspace cannot be distinguished. Git's sidebar dirty indicator and IDE
  decorations remain independent working-tree views, not pending agent-review counts.
- **Automatic IDE Mode** — Click a file mention or file change in chat to open the editor.
  Closing the file or diff closes IDE mode instead of leaving an empty editor. No manual
  IDE toggle is needed; chat messages and drafts stay open when the editor opens or closes.
- **File Editor & Tree** — [`src/renderer/src/components/FileEditor.tsx`](src/renderer/src/components/FileEditor.tsx)
  provides an in-app editor with syntax highlighting powered by Shiki, active file tabs, and context attachment.
- **Git Actions & Conflict Solver** — [`src/renderer/src/components/GitActionsView.tsx`](src/renderer/src/components/GitActionsView.tsx)
  and [`MergeConflictSolver.tsx`](src/renderer/src/components/MergeConflictSolver.tsx) render visual branch history,
  staged changes, diff inspections, and 3-way merge conflict resolution.
  Source control polls repository status and history every 10 seconds. Manual refresh, window
  focus, workspace file changes, and completed agent turns still trigger immediate updates.
  Source control discovers repositories nested inside the workspace, including linked worktrees
  with `.git` files. Each repository gets its own collapsible controls, commit message, history,
  staging, sync actions, diffs, and command output. Discovery refreshes every 30 seconds or on
  focus/manual refresh, skips hidden/dependency/build folders and symlinks, and scans up to
  10,000 directories. This does not change session worktree creation or isolation.
- **Terminal Emulator** — Built on `@xterm/xterm` and `node-pty` with shell sessions managed in
  [`src/main/services/shell-session.ts`](src/main/services/shell-session.ts) and
  [`src/renderer/src/components/TerminalView.tsx`](src/renderer/src/components/TerminalView.tsx).

### Live2D Companion & Voice Synthesis

- **Live2D Avatar** — Rendered via Cubism Core in [`Live2dCanvas.tsx`](src/renderer/src/components/Live2dCanvas.tsx)
  and [`VtuberStandalone.tsx`](src/renderer/src/components/VtuberStandalone.tsx) with interactive physics,
  expression triggers, and audio lip-sync.
  On Windows and Linux, closing the main window quits Roxy when **Run in Background** is off,
  even if companion, browser, or terminal windows remain open. With background mode on,
  closing the main window hides it instead; use the tray's **Quit** action to exit.
  macOS retains its standard close-window-without-quitting behavior.
- **RVC v2 Inference** — Local Python daemon [`script/rvc_tts_server.py`](script/rvc_tts_server.py)
  combines edge-tts generation with local GPU pitch/timbre conversion using checkpoints in `RoxyMigurdia/`.
- **Speech-to-Text** — [`src/main/services/voice.ts`](src/main/services/voice.ts) streams dictation, the "Hey Roxy" wake word
  and VTuber voice conversation through a local sherpa-onnx model; audio never leaves the machine.

### Bots

Bots keep their own identity, role, chat, model, and queue. Invoke collaborators explicitly with
`bot_invoke` or use **Send to @username** in a project chat; plain mentions do not route prompts.
Schedule interval, cron, or one-time jobs with `bot_schedule`. Roxy must remain running for jobs
to execute. See [BOTS.md](BOTS.md) for queue behavior, migration, and checks.

### Remote Workspace

Take a running session to your phone. **Remote Workspace** (bottom-left **CUSTOMIZE** group in the
sidebar) mints a room, shows a QR code + safe URL + PIN, and keeps the desktop as the authoritative host
while a phone drives it as a thin client — **your code and files never leave the machine**; only the chat
transcript and streamed agent events are relayed.

- **Host service** — [`main/services/remote.ts`](src/main/services/remote.ts) mints the session on the relay
  (configured via `ROXY_REMOTE_BASE`, defaulting to `https://roxy.schvis.com`), holds the **host token**, and maintains
  a persistent WebSocket. On a guest `hello` it sends a transcript snapshot; on a guest `prompt` it runs the turn
  locally, streaming every `LlmEvent` to the phone and local renderer simultaneously.
- **Shared turn path** — Local `llm:start` IPC calls and remote prompts both execute through
  [`main/services/session-turn.ts`](src/main/services/session-turn.ts) `runSessionTurn`.
- **Security** — Zero-login authentication: a short-lived HMAC guest token passes through the URL fragment
  and the phone must provide the 6-digit **PIN** displayed on desktop. Rooms are automatically revoked on stop,
  after repeated failed PIN attempts, or upon desktop disconnection.

<a id="translations"></a>

## Translations

Roxy ships in English, 简体中文, हिन्दी, Español, العربية, Français, Português, Русский,
Deutsch, and 日本語. Native speakers can help make the interface clearer and more natural.
Issues and pull-request descriptions are welcome in any of these languages.

- English source strings live in
  [`src/renderer/src/locales/default.json`](src/renderer/src/locales/default.json).
- Translation catalogs live in
  [`src/renderer/src/locales`](src/renderer/src/locales).
- See the [localization guide](AGENTS.md#user-facing-strings-live-in-defaultjson) before editing
  UI copy or adding a language.
- Run `npm run i18n` to validate catalog structure, placeholders, and inline markup.

## License

[MIT](LICENSE) © Roxy.

This project is a fork of [Roxy](https://github.com/roxy-gg/roxy) that is based on [opencode](https://github.com/sst/opencode) (also MIT), and retains
their copyright alongside this project's own. See [LICENSE](LICENSE) and
[`resources/prompts/ATTRIBUTION.txt`](resources/prompts/ATTRIBUTION.txt) for
details.
