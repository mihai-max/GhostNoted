import type { ProviderId } from './provider-ids'

export type ProviderCapability = 'llm' | 'transcription'
export type AuthStrategy = 'bearer' | 'anthropic' | 'google' | 'deepgram' | 'none'
export type ModelResponseShape = 'openai' | 'google' | 'ollama' | 'lmstudio'
export type ModelStability = 'production' | 'preview' | 'local' | 'alias'
export type CredentialSource = 'environment' | 'vault' | 'missing' | 'not-required'

export interface ModelOption {
  id: string
  label: string
  capability: ProviderCapability
  stability: ModelStability
  note?: string
}

export interface ProviderDefinition {
  id: ProviderId
  name: string
  description: string
  capabilities: ProviderCapability[]
  auth: AuthStrategy
  apiKeyEnv?: string
  baseUrlEnv?: string
  defaultBaseUrl: string
  modelsPath?: string
  validationPath?: string
  responseShape?: ModelResponseShape
  models: ModelOption[]
  docsUrl: string
}

export interface ProviderSettings {
  id: ProviderId
  enabled: boolean
  baseUrl: string
  llmModel?: string
  transcriptionModel?: string
  timeoutMs: number
}

export interface ProviderView extends ProviderSettings {
  credentialSource: CredentialSource
}

export interface OverlaySettings {
  visible: boolean
  clickThrough: boolean
  captureProtection: boolean
  anchor: 'top' | 'bottom'
  opacity: number
}

export interface PrivacySettings {
  cloudAudioOptIn: boolean
  storeTranscripts: boolean
  redactBeforeCloud: boolean
}

export interface SetupSettings {
  completed: boolean
  completedAt?: string
}

export interface AppSettings {
  schemaVersion: 1
  selectedLlmProvider: ProviderId
  selectedTranscriptionProvider: ProviderId
  providers: Record<ProviderId, ProviderSettings>
  overlay: OverlaySettings
  privacy: PrivacySettings
  setup: SetupSettings
}

export interface ConfigSnapshot extends Omit<AppSettings, 'providers'> {
  providers: Record<ProviderId, ProviderView>
  storageBackend: {
    encryptionAvailable: boolean
    name: string
    warning?: string
  }
}

export interface ProviderValidationResult {
  ok: boolean
  providerId: ProviderId
  latencyMs: number
  checkedAt: string
  modelCount?: number
  message: string
}

export interface ModelDiscoveryResult {
  providerId: ProviderId
  models: string[]
  source: 'remote' | 'curated'
  fetchedAt: string
}

export interface CaptureProtectionStatus {
  platform: NodeJS.Platform
  displayServer?: 'x11' | 'wayland' | 'unknown'
  level: 'enforced' | 'best-effort' | 'unsupported'
  mechanism: string
  detail: string
}

export interface OverlayRuntimeState {
  visible: boolean
  clickThrough: boolean
  captureProtection: CaptureProtectionStatus
}
