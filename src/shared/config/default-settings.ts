import { PROVIDER_IDS, type ProviderId } from './provider-ids'
import { PROVIDER_REGISTRY } from './provider-registry'
import type { AppSettings, ProviderSettings } from './types'

const firstModel = (id: ProviderId, capability: 'llm' | 'transcription') =>
  PROVIDER_REGISTRY[id].models.find((model) => model.capability === capability)?.id

export const createDefaultSettings = (): AppSettings => {
  const providers = Object.fromEntries(
    PROVIDER_IDS.map((id): [ProviderId, ProviderSettings] => [
      id,
      {
        id,
        enabled: id === 'ollama' || id === 'whispercpp',
        baseUrl: PROVIDER_REGISTRY[id].defaultBaseUrl,
        llmModel: firstModel(id, 'llm'),
        transcriptionModel: firstModel(id, 'transcription'),
        timeoutMs: id === 'ollama' || id === 'lmstudio' || id === 'llamacpp' ? 60_000 : 20_000
      }
    ])
  ) as Record<ProviderId, ProviderSettings>

  return {
    schemaVersion: 1,
    selectedLlmProvider: 'ollama',
    selectedTranscriptionProvider: 'whispercpp',
    providers,
    overlay: {
      visible: true,
      clickThrough: true,
      captureProtection: true,
      anchor: 'top',
      opacity: 0.92
    },
    privacy: {
      cloudAudioOptIn: false,
      storeTranscripts: false,
      redactBeforeCloud: true
    },
    setup: {
      completed: false
    }
  }
}
