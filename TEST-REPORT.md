# GhostNoted verification report

Date: 2026-07-26  
Local runtime platform: Windows

## Automated checks

| Check | Result |
| --- | --- |
| TypeScript typecheck | Passed |
| Vitest unit/integration suite | 7 files, 34 tests passed |
| Electron production build | Passed |
| Packaged Electron end-to-end suite | Passed |
| Production dependency audit | 0 known vulnerabilities |

The packaged end-to-end run verified:

- The five-step first-run configuration flow completes and persists.
- Local/cloud selection, route saving, privacy controls, and setup review work.
- Two isolated Electron windows load with no renderer errors.
- All 12 configured providers are rendered.
- The context-isolated preload bridge is available.
- Cloud transcription is blocked without explicit audio consent.
- Revoking consent returns transcription to local whisper.cpp.
- Credentials make an encrypted vault round-trip and never appear in settings.
- Provider validation and curated model discovery return expected results.
- Overlay state events, visibility, focusability, click-through mode, and
  always-on-top behavior work against the native `BrowserWindow`.
- All three global shortcuts are registered.
- Settings persist across a full application restart.

## Release artifacts

| Artifact | SHA-256 |
| --- | --- |
| `GhostNoted Setup 0.1.1.exe` | `E19801E0A6390CFF49828A0FF251590761ABD972DB6C7A67281DDD320F758466` |
| `GhostNoted 0.1.1.exe` | `1905D12B5BDB4C8BEF0F8773FD3291DF439FC8BF234BA4773BDC0E111247E12E` |

## Platform boundary

The Windows packaged runtime and capture-protection path were exercised
locally. Type-level and platform-branch tests cover macOS and Linux behavior,
and the included GitHub Actions workflow runs typecheck, unit tests, and the
production build on Windows, macOS, and Linux when the repository is pushed.
Native screen-capture exclusion still needs an on-device integration check for
each macOS version, Linux compositor, conferencing application, and capture
mode; the app reports Linux protection as best-effort rather than guaranteed.
