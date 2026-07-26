# Capture protection

Capture protection is treated as a capability with a reported confidence level,
not as a cosmetic overlay setting.

## Windows

`BrowserWindow.setContentProtection(true)` asks Electron to call
`SetWindowDisplayAffinity` with `WDA_EXCLUDEFROMCAPTURE`. This is the native
Windows mechanism for excluding the window from supported capture APIs.

Status: `enforced` when the Electron call succeeds.

Limitations: capture software using unsupported or privileged paths may behave
differently. Test the actual conferencing application and capture mode.

## macOS

`BrowserWindow.setContentProtection(true)` sets the native `NSWindow` sharing
type to `NSWindowSharingNone`.

Status: `enforced` when the Electron call succeeds.

Limitations: OS and capture-framework changes can alter behavior. Test both
full-display and application-window sharing on each supported macOS release.

## Linux X11

The overlay uses a dock-style, focusless, always-on-top window. Those hints make
the overlay discreet and keep it out of ordinary app switching; they do not
guarantee exclusion from root-window or compositor capture.

Status: `best-effort`.

## Linux Wayland

Wayland ScreenCast portals let the user select monitors or windows. There is no
portable client-owned flag that removes an arbitrary surface from all
full-monitor streams. Layer-shell protocols are compositor-specific and govern
placement, not universal capture exclusion.

Status: `best-effort`.

## Release gate

For each supported environment, record:

1. OS and build.
2. Display server/compositor.
3. Conferencing app and version.
4. Capture type (monitor, window, tab, or virtual display).
5. Whether the overlay is absent from the outgoing stream.

Any unverified combination must be presented to users as best-effort.
