# GhostNoted verification report

Date: 2026-07-26  
Local runtime platform: Windows

## Automated checks

| Check | Result |
| --- | --- |
| TypeScript typecheck | Passed |
| Vitest unit/integration suite | 7 files, 32 tests passed |
| Electron production build | Passed |
| Packaged Electron end-to-end suite | Passed |
| Production dependency audit | 0 known vulnerabilities |

The packaged end-to-end run verified:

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
| Artifact | SHA-256 |
| --- | --- |
| `GhostNoted Setup 0.1.0.exe` | `EF0F6F007293A3C12E8D23641498EDE73E840E65E54296E2492863B231871B08` |
| `GhostNoted 0.1.0.exe` | `A8709F8EC73E72BAE403ACA9E7402FE8A740D9B5403A25E7E31F2A423E81A9B9` |

## Platform boundary

The Windows packaged runtime and capture-protection path were exercised
locally. Type-level and platform-branch tests cover macOS and Linux behavior,
and the included GitHub Actions workflow runs typecheck, unit tests, and the
production build on Windows, macOS, and Linux when the repository is pushed.
Native screen-capture exclusion still needs an on-device integration check for
each macOS version, Linux compositor, conferencing application, and capture
mode; the app reports Linux protection as best-effort rather than guaranteed.
