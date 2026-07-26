import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultSettings } from '@shared/config/default-settings'
import type { ConfigSnapshot } from '@shared/config/types'
import type { MeetingAssistantApi } from '@shared/ipc/contracts'
import { useConfigStore } from './config-store'

const createSnapshot = (): ConfigSnapshot => {
  const settings = createDefaultSettings()
  return {
    ...settings,
    providers: Object.fromEntries(
      Object.entries(settings.providers).map(([id, provider]) => [
        id,
        {
          ...provider,
          credentialSource: provider.id === 'ollama' ? 'not-required' : 'missing'
        }
      ])
    ) as ConfigSnapshot['providers'],
    storageBackend: { encryptionAvailable: true, name: 'test' }
  }
}

const installApi = (overrides: Partial<MeetingAssistantApi> = {}) => {
  const snapshot = createSnapshot()
  const api = {
    getConfig: vi.fn().mockResolvedValue(snapshot),
    updateProvider: vi.fn().mockResolvedValue(snapshot),
    selectProvider: vi.fn().mockResolvedValue(snapshot),
    setSecret: vi.fn().mockResolvedValue(snapshot),
    deleteSecret: vi.fn().mockResolvedValue(snapshot),
    patchPrivacy: vi.fn().mockResolvedValue({
      ...snapshot,
      privacy: { ...snapshot.privacy, cloudAudioOptIn: true }
    }),
    completeSetup: vi.fn().mockResolvedValue({
      ...snapshot,
      setup: {
        completed: true,
        completedAt: '2026-07-26T12:00:00.000Z'
      }
    }),
    validateProvider: vi.fn().mockResolvedValue({
      ok: true,
      providerId: 'ollama',
      latencyMs: 4,
      checkedAt: new Date().toISOString(),
      message: 'Connected successfully.'
    }),
    discoverModels: vi.fn().mockResolvedValue({
      providerId: 'ollama',
      models: ['test-model'],
      source: 'remote',
      fetchedAt: new Date().toISOString()
    }),
    getOverlayState: vi.fn(),
    patchOverlay: vi.fn(),
    onOverlayStateChanged: vi.fn(),
    ...overrides
  } as MeetingAssistantApi

  ;(globalThis as { window?: unknown }).window = { meetingAssistant: api }
  return api
}

beforeEach(() => {
  useConfigStore.setState({
    snapshot: undefined,
    drafts: {},
    discoveredModels: {},
    validation: {},
    busy: {},
    loading: true,
    error: undefined
  })
})

describe('configuration renderer store', () => {
  it('hydrates settings and creates editable provider drafts', async () => {
    installApi()
    await useConfigStore.getState().initialize()

    expect(useConfigStore.getState().snapshot?.schemaVersion).toBe(1)
    expect(useConfigStore.getState().drafts.openrouter?.id).toBe('openrouter')
    expect(useConfigStore.getState().loading).toBe(false)
  })

  it('updates and persists provider drafts', async () => {
    const api = installApi()
    await useConfigStore.getState().initialize()
    useConfigStore.getState().updateDraft('ollama', { enabled: false })
    await useConfigStore.getState().saveProvider('ollama')

    expect(api.updateProvider).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ollama', enabled: false })
    )
    expect(useConfigStore.getState().busy.ollama).toBe(false)
  })

  it('stores connection checks and discovered model catalogs', async () => {
    installApi()
    await useConfigStore.getState().initialize()
    await useConfigStore.getState().validateProvider('ollama')
    await useConfigStore.getState().discoverModels('ollama')

    expect(useConfigStore.getState().validation.ollama?.ok).toBe(true)
    expect(useConfigStore.getState().discoveredModels.ollama).toEqual([
      'test-model'
    ])
  })

  it('updates privacy settings through the main-process bridge', async () => {
    const api = installApi()
    await useConfigStore.getState().initialize()
    await useConfigStore
      .getState()
      .patchPrivacy({ cloudAudioOptIn: true })

    expect(api.patchPrivacy).toHaveBeenCalledWith({ cloudAudioOptIn: true })
    expect(useConfigStore.getState().snapshot?.privacy.cloudAudioOptIn).toBe(true)
  })

  it('finishes first-run setup through the main-process bridge', async () => {
    const api = installApi()
    await useConfigStore.getState().initialize()

    await expect(useConfigStore.getState().completeSetup()).resolves.toBe(true)

    expect(api.completeSetup).toHaveBeenCalledOnce()
    expect(useConfigStore.getState().snapshot?.setup.completed).toBe(true)
  })

  it('shows a recoverable error instead of crashing when the bridge is absent', async () => {
    ;(globalThis as { window?: unknown }).window = {}
    await useConfigStore.getState().initialize()

    expect(useConfigStore.getState().snapshot).toBeUndefined()
    expect(useConfigStore.getState().loading).toBe(false)
    expect(useConfigStore.getState().error).toContain('bridge')
  })
})
