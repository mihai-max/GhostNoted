# GhostNoted

GhostNoted is an open-source, privacy-first meeting assistant foundation built
with Electron, React, and TypeScript. Phase 1 includes a standard configuration
window and a separate liquid-glass overlay window. Phase 2 adds secure,
multi-provider configuration, endpoint validation, and model discovery. Phase 3
adds the OS capture-protection boundary and reports its actual support level.

The app opens with a five-step first-run configuration flow:

1. Choose private local inference or cloud providers.
2. Configure the assistant model, endpoint, model, and encrypted API key.
3. Configure local or explicitly consented cloud transcription.
4. Review overlay and privacy boundaries.
5. Confirm active routes and enter the dashboard.

Each provider can be saved and tested in place. The interaction is informed by
the Apache-2.0-licensed
[`Prat011/free-cluely`](https://github.com/Prat011/free-cluely) model selector,
then reimplemented on GhostNoted's encrypted multi-provider configuration
architecture. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Run locally

```bash
npm install
npm run dev
```

Useful commands:

```bash
npm run typecheck
npm test
npm run test:e2e
npm run test:e2e:packaged
npm run build
npm run dist
```

The overlay starts in click-through mode. Use:

- `Ctrl/Cmd+Shift+Space` to toggle click-through mode.
- `Ctrl/Cmd+Shift+O` to show or hide the overlay.
- `Ctrl/Cmd+,` to focus the dashboard.

`npm run test:e2e` launches both real Electron windows with a disposable
temporary profile. It completes the first-run setup, then verifies the preload
bridge, provider settings, privacy guards, encrypted credential round-trips,
overlay events, and persistence without touching the user's normal app data.

After `npm run dist`, `npm run test:e2e:packaged` repeats the same checks against
the unpacked production executable and also verifies native overlay visibility,
focusability, always-on-top behavior, and global-shortcut registration.

## Architecture

```text
src/
├── main/
│   ├── capture/          OS capture-protection capability boundary
│   ├── config/           settings persistence, env resolution, discovery
│   ├── ipc/              validated renderer ↔ main handlers
│   ├── security/         encrypted API-key vault
│   ├── windows/          dashboard and overlay BrowserWindows
│   └── index.ts          lifecycle and global hotkeys
├── preload/
│   └── index.ts          narrow, typed contextBridge API
├── renderer/
│   ├── index.html
│   └── src/
│       ├── components/   Material 3 dashboard and Liquid Glass overlay
│       ├── store/        Zustand configuration state
│       └── styles/
└── shared/
    ├── config/           provider registry, schemas, current model defaults
    └── ipc/              shared IPC contracts
```

## Secrets and privacy

- API keys are never returned to the renderer and never written to
  `settings.json`.
- Keys entered in the dashboard are encrypted through Electron `safeStorage`
  before being saved under the app's user-data directory.
- Environment variables are supported and take precedence over stored keys.
- Plain `http://` provider endpoints are rejected unless the host is local
  loopback.
- Local Ollama + whisper.cpp are the default routes. Cloud providers are opt-in.
- Selecting cloud transcription is rejected until cloud-audio consent is
  explicitly enabled. Revoking consent immediately returns STT to whisper.cpp.

On Linux, check the dashboard's storage-backend warning. Some desktop sessions
do not provide a secure keyring, and Electron may report a weaker backend.

## Screen-share protection: important limitation

Electron's `setContentProtection(true)` maps to
`WDA_EXCLUDEFROMCAPTURE` on Windows and `NSWindowSharingNone` on macOS. The app
applies it before showing the overlay.

Linux does not provide a universal window-owned "exclude me from every capture"
API. X11 dock/window hints and Wayland layer-shell placement affect composition,
not every capture pipeline. GhostNoted therefore reports Linux as
**best-effort**, never as guaranteed. The user must test the exact compositor,
display server, conferencing app, and capture mode. Full-monitor capture may
still include the overlay.

The app must not claim invisibility until the selected capture path is verified.
See [`docs/capture-protection.md`](docs/capture-protection.md).

## Git

The project is initialized as a Git repository on `main`. `.gitignore`,
`.gitattributes`, `.editorconfig`, and a cross-platform GitHub Actions workflow
are included. Review the working tree, then create the first commit when ready:

```bash
git add .
git commit -m "Initial GhostNoted foundation"
```

## Model defaults

Defaults were reviewed against official provider catalogs on 2026-07-26.
Runtime model discovery is the long-term source of truth:

- OpenAI: `gpt-5.6-terra` (balanced, low-latency default)
- OpenRouter: `~openai/gpt-latest` (evergreen provider alias)
- Anthropic: `claude-sonnet-5`
- Google: `gemini-3.6-flash`
- xAI: `grok-4.5`
- Groq: `openai/gpt-oss-120b`
- Cerebras: `gpt-oss-120b`
- Ollama / LM Studio: local `gpt-oss:20b` / `openai/gpt-oss-20b`
- OpenAI transcription: `gpt-realtime-whisper`
- Groq transcription: `whisper-large-v3-turbo`
- Deepgram: `nova-3`

Provider source URLs are kept alongside the defaults in
`src/shared/config/provider-registry.ts`.
