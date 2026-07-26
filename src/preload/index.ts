import { contextBridge, ipcRenderer } from 'electron'
import type { ProviderId } from '@shared/config/provider-ids'
import type {
  OverlayRuntimeState,
  OverlaySettings,
  PrivacySettings,
  ProviderCapability,
  ProviderSettings
} from '@shared/config/types'
import {
  IPC_CHANNELS,
  type MeetingAssistantApi
} from '@shared/ipc/contracts'

const api: MeetingAssistantApi = {
  getConfig: () => ipcRenderer.invoke(IPC_CHANNELS.configGet),
  updateProvider: (settings: ProviderSettings) =>
    ipcRenderer.invoke(IPC_CHANNELS.configUpdateProvider, settings),
  selectProvider: (capability: ProviderCapability, providerId: ProviderId) =>
    ipcRenderer.invoke(IPC_CHANNELS.configSelectProvider, {
      capability,
      providerId
    }),
  setSecret: (providerId: ProviderId, apiKey: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.configSetSecret, { providerId, apiKey }),
  deleteSecret: (providerId: ProviderId) =>
    ipcRenderer.invoke(IPC_CHANNELS.configDeleteSecret, { providerId }),
  patchPrivacy: (patch: Partial<PrivacySettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.configPatchPrivacy, patch),
  completeSetup: () => ipcRenderer.invoke(IPC_CHANNELS.configCompleteSetup),
  validateProvider: (providerId: ProviderId) =>
    ipcRenderer.invoke(IPC_CHANNELS.providerValidate, { providerId }),
  discoverModels: (providerId: ProviderId) =>
    ipcRenderer.invoke(IPC_CHANNELS.providerDiscoverModels, { providerId }),
  getOverlayState: () => ipcRenderer.invoke(IPC_CHANNELS.overlayGetState),
  patchOverlay: (patch: Partial<OverlaySettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.overlayPatch, patch),
  onOverlayStateChanged: (
    listener: (state: OverlayRuntimeState) => void
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: OverlayRuntimeState) =>
      listener(state)
    ipcRenderer.on(IPC_CHANNELS.overlayStateChanged, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.overlayStateChanged, handler)
  }
}

contextBridge.exposeInMainWorld('meetingAssistant', api)
