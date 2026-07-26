import type { BrowserWindow } from 'electron'
import type { CaptureProtectionStatus } from '@shared/config/types'

const linuxDisplayServer = (): 'x11' | 'wayland' | 'unknown' => {
  const session = process.env.XDG_SESSION_TYPE?.toLowerCase()
  if (session === 'x11' || session === 'wayland') return session
  if (process.env.WAYLAND_DISPLAY) return 'wayland'
  if (process.env.DISPLAY) return 'x11'
  return 'unknown'
}

export const applyCaptureProtection = (
  window: BrowserWindow,
  enabled: boolean
): CaptureProtectionStatus => {
  try {
    window.setContentProtection(enabled)
  } catch (error) {
    return {
      platform: process.platform,
      level: 'unsupported',
      mechanism: 'native call failed',
      detail:
        error instanceof Error
          ? `Capture protection could not be applied: ${error.message}`
          : 'Capture protection could not be applied.'
    }
  }

  if (!enabled) {
    return {
      platform: process.platform,
      level: 'unsupported',
      mechanism: 'disabled',
      detail: 'Capture protection is disabled in overlay settings.'
    }
  }

  if (process.platform === 'win32') {
    return {
      platform: process.platform,
      level: 'enforced',
      mechanism: 'WDA_EXCLUDEFROMCAPTURE via Electron',
      detail:
        'The native Windows display-affinity flag is active. Verify the target capture application before relying on it.'
    }
  }

  if (process.platform === 'darwin') {
    return {
      platform: process.platform,
      level: 'enforced',
      mechanism: 'NSWindowSharingNone via Electron',
      detail:
        'The native macOS window sharing flag is active. Verify the target capture application before relying on it.'
    }
  }

  if (process.platform === 'linux') {
    const displayServer = linuxDisplayServer()
    return {
      platform: process.platform,
      displayServer,
      level: 'best-effort',
      mechanism:
        displayServer === 'wayland'
          ? 'focusless overlay; compositor capture policy'
          : 'dock-type X11 overlay hints',
      detail:
        'Linux has no portable per-window exclusion flag for every monitor-capture path. Full-monitor sharing may include the overlay.'
    }
  }

  return {
    platform: process.platform,
    level: 'unsupported',
    mechanism: 'none',
    detail: 'No capture-protection adapter is available for this platform.'
  }
}
