import { describe, expect, it } from 'vitest'
import { createDefaultSettings } from './default-settings'
import { PROVIDER_REGISTRY } from './provider-registry'
import { parseAppSettings } from './schema'

describe('provider configuration', () => {
  it('creates a complete schema-valid privacy-first configuration', () => {
    const defaults = createDefaultSettings()
    const parsed = parseAppSettings(defaults)

    expect(parsed.selectedLlmProvider).toBe('ollama')
    expect(parsed.selectedTranscriptionProvider).toBe('whispercpp')
    expect(parsed.privacy.cloudAudioOptIn).toBe(false)
    expect(parsed.setup.completed).toBe(false)
    expect(parsed.providers.openrouter).toBeDefined()
  })

  it('uses current curated provider defaults', () => {
    expect(PROVIDER_REGISTRY.openai.models[0]?.id).toBe('gpt-5.6-terra')
    expect(PROVIDER_REGISTRY.openrouter.models[0]?.id).toBe('~openai/gpt-latest')
    expect(PROVIDER_REGISTRY.anthropic.models[0]?.id).toBe('claude-sonnet-5')
    expect(PROVIDER_REGISTRY.google.models[0]?.id).toBe('gemini-3.6-flash')
    expect(PROVIDER_REGISTRY.xai.models[0]?.id).toBe('grok-4.5')
  })

  it('does not place API keys in persisted settings', () => {
    const serialized = JSON.stringify(createDefaultSettings())
    expect(serialized).not.toContain('apiKey')
    expect(serialized).not.toContain('secret')
  })
})
