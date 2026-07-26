import { ipcMain } from 'electron'
import { PROVIDER_REGISTRY } from '@shared/config/provider-registry'
import {
  ProviderRequestSchema,
  SecretDeleteSchema,
  SecretUpdateSchema
} from '@shared/config/schema'
import type {
  AppSettings,
  ConfigSnapshot,
  ProviderSettings
} from '@shared/config/types'
import { IPC_CHANNELS } from '@shared/ipc/contracts'
import { EnvironmentManager } from '../config/environment-manager'
import {
  discoverProviderModels,
  validateProviderConnection
} from '../config/provider-client'
import type { SettingsRepository } from '../config/settings-repository'
import type { SecretVault } from '../security/secret-vault'
import type { WindowController } from '../windows/window-controller'

interface HandlerDependencies {
  settings: SettingsRepository
  vault: SecretVault
  environment: EnvironmentManager
  windows: WindowController
}

const effectiveProvider = async (
  provider: ProviderSettings,
  environment: EnvironmentManager
): Promise<ProviderSettings> => ({
  ...provider,
  baseUrl: environment.getEffectiveBaseUrl(provider.id, provider)
})

const snapshot = async (
  settings: AppSettings,
  dependencies: HandlerDependencies
): Promise<ConfigSnapshot> => {
  const entries = await Promise.all(
    Object.values(settings.providers).map(async (provider) => {
      const credential = await dependencies.environment.getCredential(provider.id)
      return [
        provider.id,
        {
          ...(await effectiveProvider(provider, dependencies.environment)),
          credentialSource: credential.source
        }
      ] as const
    })
  )

  return {
    ...settings,
    providers: Object.fromEntries(entries) as ConfigSnapshot['providers'],
    storageBackend: dependencies.vault.getStorageBackend()
  }
}

export const registerIpcHandlers = (dependencies: HandlerDependencies): void => {
  ipcMain.handle(IPC_CHANNELS.configGet, async () =>
    snapshot(await dependencies.settings.get(), dependencies)
  )

  ipcMain.handle(IPC_CHANNELS.configUpdateProvider, async (_event, value: unknown) =>
    snapshot(await dependencies.settings.updateProvider(value), dependencies)
  )

  ipcMain.handle(
    IPC_CHANNELS.configSelectProvider,
    async (_event, value: unknown) =>
      snapshot(
        await dependencies.settings.updateSelectedProvider(value),
        dependencies
      )
  )

  ipcMain.handle(IPC_CHANNELS.configSetSecret, async (_event, value: unknown) => {
    const update = SecretUpdateSchema.parse(value)
    await dependencies.vault.setSecret(update.providerId, update.apiKey)
    return snapshot(await dependencies.settings.get(), dependencies)
  })

  ipcMain.handle(IPC_CHANNELS.configDeleteSecret, async (_event, value: unknown) => {
    const update = SecretDeleteSchema.parse(value)
    await dependencies.vault.deleteSecret(update.providerId)
    return snapshot(await dependencies.settings.get(), dependencies)
  })

  ipcMain.handle(IPC_CHANNELS.configPatchPrivacy, async (_event, value: unknown) =>
    snapshot(await dependencies.settings.updatePrivacy(value), dependencies)
  )

  ipcMain.handle(IPC_CHANNELS.configCompleteSetup, async () =>
    snapshot(await dependencies.settings.completeSetup(), dependencies)
  )

  ipcMain.handle(IPC_CHANNELS.providerValidate, async (_event, value: unknown) => {
    const { providerId } = ProviderRequestSchema.parse(value)
    const settings = await dependencies.settings.get()
    const provider = await effectiveProvider(
      settings.providers[providerId],
      dependencies.environment
    )
    const credential = await dependencies.environment.getCredential(providerId)
    return validateProviderConnection(provider, credential.value)
  })

  ipcMain.handle(
    IPC_CHANNELS.providerDiscoverModels,
    async (_event, value: unknown) => {
      const { providerId } = ProviderRequestSchema.parse(value)
      const definition = PROVIDER_REGISTRY[providerId]
      const settings = await dependencies.settings.get()
      const provider = await effectiveProvider(
        settings.providers[providerId],
        dependencies.environment
      )
      const credential = await dependencies.environment.getCredential(providerId)

      if (definition.auth !== 'none' && !credential.value) {
        return {
          providerId,
          models: definition.models.map((model) => model.id),
          source: 'curated',
          fetchedAt: new Date().toISOString()
        }
      }

      return discoverProviderModels(provider, credential.value)
    }
  )

  ipcMain.handle(IPC_CHANNELS.overlayGetState, () =>
    dependencies.windows.getOverlayState()
  )

  ipcMain.handle(IPC_CHANNELS.overlayPatch, async (_event, value: unknown) => {
    const updated = await dependencies.settings.updateOverlay(value)
    return dependencies.windows.applyOverlaySettings(updated.overlay)
  })
}
