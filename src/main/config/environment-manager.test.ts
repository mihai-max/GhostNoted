import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultSettings } from '@shared/config/default-settings'
import { EnvironmentManager } from './environment-manager'

const ORIGINAL_OPENAI_KEY = process.env.OPENAI_API_KEY
const ORIGINAL_OLLAMA_URL = process.env.OLLAMA_BASE_URL

afterEach(() => {
  if (ORIGINAL_OPENAI_KEY === undefined) delete process.env.OPENAI_API_KEY
  else process.env.OPENAI_API_KEY = ORIGINAL_OPENAI_KEY

  if (ORIGINAL_OLLAMA_URL === undefined) delete process.env.OLLAMA_BASE_URL
  else process.env.OLLAMA_BASE_URL = ORIGINAL_OLLAMA_URL
})

describe('environment manager', () => {
  it('prefers environment credentials over the encrypted vault', async () => {
    process.env.OPENAI_API_KEY = 'environment-key'
    const vault = {
      getSecret: async () => 'vault-key'
    }
    const manager = new EnvironmentManager(vault)

    await expect(manager.getCredential('openai')).resolves.toEqual({
      value: 'environment-key',
      source: 'environment'
    })
  })

  it('falls back to the vault and reports missing credentials', async () => {
    delete process.env.OPENAI_API_KEY
    const withSecret = new EnvironmentManager({
      getSecret: async () => 'vault-key'
    })
    const withoutSecret = new EnvironmentManager({
      getSecret: async () => undefined
    })

    await expect(withSecret.getCredential('openai')).resolves.toEqual({
      value: 'vault-key',
      source: 'vault'
    })
    await expect(withoutSecret.getCredential('openai')).resolves.toEqual({
      source: 'missing'
    })
  })

  it('reports local providers as not requiring credentials', async () => {
    const manager = new EnvironmentManager({
      getSecret: async () => undefined
    })

    await expect(manager.getCredential('ollama')).resolves.toEqual({
      source: 'not-required'
    })
  })

  it('applies endpoint environment overrides', () => {
    process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:22555'
    const manager = new EnvironmentManager({
      getSecret: async () => undefined
    })
    const settings = createDefaultSettings().providers.ollama

    expect(manager.getEffectiveBaseUrl('ollama', settings)).toBe(
      'http://127.0.0.1:22555'
    )
  })
})
