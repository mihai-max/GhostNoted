import { app } from 'electron'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createDefaultSettings } from '@shared/config/default-settings'
import { PROVIDER_IDS, type ProviderId } from '@shared/config/provider-ids'
import { PROVIDER_REGISTRY } from '@shared/config/provider-registry'
import {
  AppSettingsSchema,
  OverlayPatchSchema,
  PrivacyPatchSchema,
  ProviderSettingsUpdateSchema,
  SelectedProviderUpdateSchema
} from '@shared/config/schema'
import type {
  AppSettings,
  OverlaySettings,
  PrivacySettings,
  ProviderCapability,
  ProviderSettings
} from '@shared/config/types'

export class SettingsRepository {
  private readonly filePath: string
  private cache: AppSettings | undefined

  constructor(filePath = join(app.getPath('userData'), 'settings.v1.json')) {
    this.filePath = filePath
  }

  async get(): Promise<AppSettings> {
    if (this.cache) return structuredClone(this.cache)

    const defaults = createDefaultSettings()
    try {
      const raw = JSON.parse(await readFile(this.filePath, 'utf8')) as Partial<AppSettings>
      const mergedProviders = Object.fromEntries(
        PROVIDER_IDS.map((id) => [
          id,
          {
            ...defaults.providers[id],
            ...(raw.providers?.[id] ?? {}),
            id
          }
        ])
      )

      this.cache = AppSettingsSchema.parse({
        ...defaults,
        ...raw,
        providers: mergedProviders,
        overlay: { ...defaults.overlay, ...(raw.overlay ?? {}) },
        privacy: { ...defaults.privacy, ...(raw.privacy ?? {}) },
        setup: { ...defaults.setup, ...(raw.setup ?? {}) }
      }) as AppSettings
    } catch {
      this.cache = defaults
    }

    return structuredClone(this.cache)
  }

  async updateProvider(value: unknown): Promise<AppSettings> {
    const provider = ProviderSettingsUpdateSchema.parse(value) as ProviderSettings
    return this.update((settings) => {
      settings.providers[provider.id] = provider
      if (!provider.enabled && settings.selectedLlmProvider === provider.id) {
        settings.selectedLlmProvider = 'ollama'
        settings.providers.ollama.enabled = true
      }
      if (
        !provider.enabled &&
        settings.selectedTranscriptionProvider === provider.id
      ) {
        settings.selectedTranscriptionProvider = 'whispercpp'
        settings.providers.whispercpp.enabled = true
      }
    })
  }

  async updateSelectedProvider(
    value: unknown
  ): Promise<AppSettings> {
    const update = SelectedProviderUpdateSchema.parse(value) as {
      capability: ProviderCapability
      providerId: ProviderId
    }

    return this.update((settings) => {
      const definition = PROVIDER_REGISTRY[update.providerId]
      if (!definition.capabilities.includes(update.capability)) {
        throw new Error(
          `${definition.name} does not support ${update.capability}.`
        )
      }
      if (
        update.capability === 'transcription' &&
        definition.auth !== 'none' &&
        !settings.privacy.cloudAudioOptIn
      ) {
        throw new Error(
          'Enable cloud audio in Privacy before selecting a cloud transcription provider.'
        )
      }
      settings.providers[update.providerId].enabled = true
      if (update.capability === 'llm') {
        settings.selectedLlmProvider = update.providerId
      } else {
        settings.selectedTranscriptionProvider = update.providerId
      }
    })
  }

  async updateOverlay(value: unknown): Promise<AppSettings> {
    const patch = OverlayPatchSchema.parse(value) as Partial<OverlaySettings>
    return this.update((settings) => {
      settings.overlay = { ...settings.overlay, ...patch }
    })
  }

  async updatePrivacy(value: unknown): Promise<AppSettings> {
    const patch = PrivacyPatchSchema.parse(value) as Partial<PrivacySettings>
    return this.update((settings) => {
      settings.privacy = { ...settings.privacy, ...patch }
      if (
        patch.cloudAudioOptIn === false &&
        PROVIDER_REGISTRY[settings.selectedTranscriptionProvider].auth !== 'none'
      ) {
        settings.selectedTranscriptionProvider = 'whispercpp'
        settings.providers.whispercpp.enabled = true
      }
    })
  }

  async completeSetup(): Promise<AppSettings> {
    return this.update((settings) => {
      settings.setup = {
        completed: true,
        completedAt: new Date().toISOString()
      }
    })
  }

  private async update(mutator: (settings: AppSettings) => void): Promise<AppSettings> {
    const settings = await this.get()
    mutator(settings)
    const parsed = AppSettingsSchema.parse(settings) as AppSettings
    await this.write(parsed)
    return structuredClone(parsed)
  }

  private async write(settings: AppSettings): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporaryPath = `${this.filePath}.tmp`
    await writeFile(temporaryPath, JSON.stringify(settings, null, 2), {
      encoding: 'utf8',
      mode: 0o600
    })
    await rename(temporaryPath, this.filePath)
    this.cache = structuredClone(settings)
  }
}
