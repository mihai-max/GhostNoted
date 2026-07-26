import type { ProviderId } from '../config/provider-ids'
import type {
  ConfigSnapshot,
  ModelDiscoveryResult,
  OverlayRuntimeState,
  OverlaySettings,
  PrivacySettings,
  ProviderCapability,
  ProviderSettings,
  ProviderValidationResult
} from '../config/types'

export const IPC_CHANNELS = {
  configGet: 'config:get',
  configUpdateProvider: 'config:update-provider',
  configSelectProvider: 'config:select-provider',
  configSetSecret: 'config:set-secret',
  configDeleteSecret: 'config:delete-secret',
  configPatchPrivacy: 'config:patch-privacy',
  configCompleteSetup: 'config:complete-setup',
  providerValidate: 'provider:validate',
  providerDiscoverModels: 'provider:discover-models',
  overlayGetState: 'overlay:get-state',
  overlayPatch: 'overlay:patch',
  overlayStateChanged: 'overlay:state-changed'
} as const

export interface MeetingAssistantApi {
  getConfig(): Promise<ConfigSnapshot>
  updateProvider(settings: ProviderSettings): Promise<ConfigSnapshot>
  selectProvider(
    capability: ProviderCapability,
    providerId: ProviderId
  ): Promise<ConfigSnapshot>
  setSecret(providerId: ProviderId, apiKey: string): Promise<ConfigSnapshot>
  deleteSecret(providerId: ProviderId): Promise<ConfigSnapshot>
  patchPrivacy(patch: Partial<PrivacySettings>): Promise<ConfigSnapshot>
  completeSetup(): Promise<ConfigSnapshot>
  validateProvider(providerId: ProviderId): Promise<ProviderValidationResult>
  discoverModels(providerId: ProviderId): Promise<ModelDiscoveryResult>
  getOverlayState(): Promise<OverlayRuntimeState>
  patchOverlay(patch: Partial<OverlaySettings>): Promise<OverlayRuntimeState>
  onOverlayStateChanged(
    listener: (state: OverlayRuntimeState) => void
  ): () => void
}
