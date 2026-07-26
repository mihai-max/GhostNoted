import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import type {
  OverlayRuntimeState,
  OverlaySettings
} from '@shared/config/types'
import { IPC_CHANNELS } from '@shared/ipc/contracts'
import { applyCaptureProtection } from '../capture/capture-protection'
import { loadRenderer } from './load-renderer'

export class WindowController {
  private dashboard: BrowserWindow | undefined
  private overlay: BrowserWindow | undefined
  private quitting = false
  private overlayState: OverlayRuntimeState | undefined

  async create(overlaySettings: OverlaySettings): Promise<void> {
    this.dashboard = this.createDashboardWindow()
    this.overlay = this.createOverlayWindow()

    this.dashboard.once('ready-to-show', () => this.dashboard?.show())
    this.overlay.once('ready-to-show', () => {
      if (overlaySettings.visible) this.overlay?.showInactive()
    })

    this.overlayState = {
      visible: overlaySettings.visible,
      clickThrough: overlaySettings.clickThrough,
      captureProtection: applyCaptureProtection(
        this.overlay,
        overlaySettings.captureProtection
      )
    }

    this.applyOverlaySettings(overlaySettings, false)

    await Promise.all([
      loadRenderer(this.dashboard, 'dashboard'),
      loadRenderer(this.overlay, 'overlay')
    ])
  }

  prepareToQuit(): void {
    this.quitting = true
  }

  showDashboard(): void {
    if (!this.dashboard || this.dashboard.isDestroyed()) return
    this.dashboard.show()
    this.dashboard.focus()
  }

  getOverlayState(): OverlayRuntimeState {
    if (!this.overlayState) {
      throw new Error('Overlay window has not been initialized.')
    }
    return structuredClone(this.overlayState)
  }

  applyOverlaySettings(
    settings: OverlaySettings,
    reveal = true
  ): OverlayRuntimeState {
    if (!this.overlay || this.overlay.isDestroyed()) {
      throw new Error('Overlay window has not been initialized.')
    }

    this.overlay.setIgnoreMouseEvents(settings.clickThrough, {
      forward: settings.clickThrough
    })
    this.overlay.setFocusable(!settings.clickThrough)
    this.positionOverlay(settings.anchor)
    this.overlay.webContents.send('overlay:visual-settings', {
      opacity: settings.opacity
    })

    if (settings.visible && reveal) {
      this.overlay.showInactive()
    } else if (!settings.visible) {
      this.overlay.hide()
    }

    this.overlayState = {
      visible: settings.visible,
      clickThrough: settings.clickThrough,
      captureProtection: applyCaptureProtection(
        this.overlay,
        settings.captureProtection
      )
    }
    this.broadcastOverlayState()
    return this.getOverlayState()
  }

  private createDashboardWindow(): BrowserWindow {
    const window = new BrowserWindow({
      title: 'GhostNoted',
      width: 1180,
      height: 780,
      minWidth: 920,
      minHeight: 640,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#0b1018',
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      webPreferences: {
        preload: join(__dirname, '../preload/index.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    window.on('close', (event) => {
      if (!this.quitting) {
        event.preventDefault()
        window.hide()
      }
    })
    window.setMenuBarVisibility(false)

    return window
  }

  private createOverlayWindow(): BrowserWindow {
    const platformType =
      process.platform === 'darwin'
        ? 'panel'
        : process.platform === 'linux'
          ? 'dock'
          : 'toolbar'

    const window = new BrowserWindow({
      title: 'GhostNoted Overlay',
      width: 456,
      height: 72,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      hasShadow: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      type: platformType,
      webPreferences: {
        preload: join(__dirname, '../preload/index.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })

    window.setAlwaysOnTop(true, 'screen-saver')
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    window.setIgnoreMouseEvents(true, { forward: true })
    return window
  }

  private positionOverlay(anchor: OverlaySettings['anchor']): void {
    if (!this.overlay || this.overlay.isDestroyed()) return
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const [width, height] = this.overlay.getSize()
    const x = Math.round(workArea.x + (workArea.width - width) / 2)
    const y =
      anchor === 'top'
        ? workArea.y + 20
        : workArea.y + workArea.height - height - 20
    this.overlay.setPosition(x, y, false)
  }

  private broadcastOverlayState(): void {
    if (!this.overlayState) return
    for (const window of [this.dashboard, this.overlay]) {
      if (window && !window.isDestroyed()) {
        window.webContents.send(IPC_CHANNELS.overlayStateChanged, this.overlayState)
      }
    }
  }
}
