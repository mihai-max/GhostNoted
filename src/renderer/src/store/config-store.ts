import { create } from 'zustand'
import type { ProviderId } from '@shared/config/provider-ids'
import type {
  ConfigSnapshot,
  ModelDiscoveryResult,
  OverlaySettings,
  PrivacySettings,
  ProviderCapability,
  ProviderSettings,
  ProviderValidationResult
} from '@shared/config/types'

type ProviderDrafts = Partial<Record<ProviderId, ProviderSettings>>
type ProviderBusyState = Partial<Record<ProviderId, boolean>>

interface ConfigStore {
  snapshot?: ConfigSnapshot
  drafts: ProviderDrafts
  discoveredModels: Partial<Record<ProviderId, string[]>>
  validation: Partial<Record<ProviderId, ProviderValidationResult>>
  busy: ProviderBusyState
  loading: boolean
  error?: string
  initialize(): Promise<void>
  clearError(): void
  updateDraft(providerId: ProviderId, patch: Partial<ProviderSettings>): void
  saveProvider(providerId: ProviderId): Promise<void>
  selectProvider(
    capability: ProviderCapability,
    providerId: ProviderId
  ): Promise<void>
  setApiKey(providerId: ProviderId, value: string): Promise<void>
  deleteApiKey(providerId: ProviderId): Promise<void>
  patchPrivacy(patch: Partial<PrivacySettings>): Promise<void>
  completeSetup(): Promise<boolean>
  validateProvider(providerId: ProviderId): Promise<void>
  discoverModels(providerId: ProviderId): Promise<void>
  patchOverlay(patch: Partial<OverlaySettings>): Promise<void>
}

const draftsFromSnapshot = (snapshot: ConfigSnapshot): ProviderDrafts =>
  Object.fromEntries(
    Object.entries(snapshot.providers).map(([id, provider]) => [
      id,
      {
        id: provider.id,
        enabled: provider.enabled,
        baseUrl: provider.baseUrl,
        llmModel: provider.llmModel,
        transcriptionModel: provider.transcriptionModel,
        timeoutMs: provider.timeoutMs
      }
    ])
  ) as ProviderDrafts

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'An unexpected configuration error occurred.'

const withBusy = (
  set: (
    patch:
      | Partial<ConfigStore>
      | ((state: ConfigStore) => Partial<ConfigStore>)
  ) => void,
  providerId: ProviderId,
  value: boolean
) =>
  set((state) => ({
    busy: { ...state.busy, [providerId]: value }
  }))

export const useConfigStore = create<ConfigStore>((set, get) => ({
  drafts: {},
  discoveredModels: {},
  validation: {},
  busy: {},
  loading: true,

  clearError: () => set({ error: undefined }),

  initialize: async () => {
    set({ loading: true, error: undefined })
    try {
      if (!window.meetingAssistant) {
        throw new Error(
          'The secure desktop bridge did not load. Restart the app or reinstall the current build.'
        )
      }
      const snapshot = await window.meetingAssistant.getConfig()
      set({
        snapshot,
        drafts: draftsFromSnapshot(snapshot),
        loading: false
      })
    } catch (error) {
      set({ error: errorMessage(error), loading: false })
    }
  },

  updateDraft: (providerId, patch) =>
    set((state) => {
      const current =
        state.drafts[providerId] ?? state.snapshot?.providers[providerId]
      if (!current) return state
      return {
        drafts: {
          ...state.drafts,
          [providerId]: { ...current, ...patch }
        }
      }
    }),

  saveProvider: async (providerId) => {
    const draft = get().drafts[providerId]
    if (!draft) return
    withBusy(set, providerId, true)
    try {
      const snapshot = await window.meetingAssistant.updateProvider(draft)
      set({
        snapshot,
        drafts: draftsFromSnapshot(snapshot),
        error: undefined
      })
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  selectProvider: async (capability, providerId) => {
    withBusy(set, providerId, true)
    try {
      const snapshot = await window.meetingAssistant.selectProvider(
        capability,
        providerId
      )
      set({ snapshot, drafts: draftsFromSnapshot(snapshot), error: undefined })
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  setApiKey: async (providerId, value) => {
    withBusy(set, providerId, true)
    try {
      const snapshot = await window.meetingAssistant.setSecret(providerId, value)
      set({ snapshot, drafts: draftsFromSnapshot(snapshot), error: undefined })
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  deleteApiKey: async (providerId) => {
    withBusy(set, providerId, true)
    try {
      const snapshot = await window.meetingAssistant.deleteSecret(providerId)
      set({ snapshot, drafts: draftsFromSnapshot(snapshot), error: undefined })
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  patchPrivacy: async (patch) => {
    try {
      const snapshot = await window.meetingAssistant.patchPrivacy(patch)
      set({ snapshot, drafts: draftsFromSnapshot(snapshot), error: undefined })
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  validateProvider: async (providerId) => {
    withBusy(set, providerId, true)
    try {
      const result = await window.meetingAssistant.validateProvider(providerId)
      set((state) => ({
        validation: { ...state.validation, [providerId]: result },
        error: undefined
      }))
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  discoverModels: async (providerId) => {
    withBusy(set, providerId, true)
    try {
      const result: ModelDiscoveryResult =
        await window.meetingAssistant.discoverModels(providerId)
      set((state) => ({
        discoveredModels: {
          ...state.discoveredModels,
          [providerId]: result.models
        },
        error: undefined
      }))
    } catch (error) {
      set({ error: errorMessage(error) })
    } finally {
      withBusy(set, providerId, false)
    }
  },

  patchOverlay: async (patch) => {
    try {
      await window.meetingAssistant.patchOverlay(patch)
      const snapshot = get().snapshot
      if (snapshot) {
        set({
          snapshot: {
            ...snapshot,
            overlay: { ...snapshot.overlay, ...patch }
          }
        })
      }
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  completeSetup: async () => {
    try {
      const snapshot = await window.meetingAssistant.completeSetup()
      set({
        snapshot,
        drafts: draftsFromSnapshot(snapshot),
        error: undefined
      })
      return true
    } catch (error) {
      set({ error: errorMessage(error) })
      return false
    }
  }
}))
