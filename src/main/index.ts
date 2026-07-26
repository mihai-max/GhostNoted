import { app, globalShortcut } from 'electron'
import { EnvironmentManager } from './config/environment-manager'
import { SettingsRepository } from './config/settings-repository'
import { registerIpcHandlers } from './ipc/register-handlers'
import { SecretVault } from './security/secret-vault'
import { WindowController } from './windows/window-controller'

const customUserDataDirectory = process.env.GHOSTNOTED_USER_DATA_DIR?.trim()
if (customUserDataDirectory) {
  app.setPath('userData', customUserDataDirectory)
}

const singleInstance = app.requestSingleInstanceLock()

if (!singleInstance) {
  app.quit()
} else {
  const settings = new SettingsRepository()
  const vault = new SecretVault()
  const environment = new EnvironmentManager(vault)
  const windows = new WindowController()

  app.setName('GhostNoted')

  app.on('second-instance', () => windows.showDashboard())
  app.on('before-quit', () => windows.prepareToQuit())
  app.on('will-quit', () => globalShortcut.unregisterAll())

  void app.whenReady().then(async () => {
    const initialSettings = await settings.get()
    registerIpcHandlers({ settings, vault, environment, windows })
    await windows.create(initialSettings.overlay)

    globalShortcut.register('CommandOrControl+Shift+Space', () => {
      void (async () => {
        const current = await settings.get()
        const updated = await settings.updateOverlay({
          clickThrough: !current.overlay.clickThrough
        })
        windows.applyOverlaySettings(updated.overlay)
      })()
    })

    globalShortcut.register('CommandOrControl+Shift+O', () => {
      void (async () => {
        const current = await settings.get()
        const updated = await settings.updateOverlay({
          visible: !current.overlay.visible
        })
        windows.applyOverlaySettings(updated.overlay)
      })()
    })

    globalShortcut.register('CommandOrControl+,', () => windows.showDashboard())

    app.on('activate', () => windows.showDashboard())
  })
}
