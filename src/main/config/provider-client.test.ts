import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultSettings } from '@shared/config/default-settings'
import {
  assertSafeProviderUrl,
  discoverProviderModels,
  validateProviderConnection
} from './provider-client'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('provider endpoint policy', () => {
  it('allows HTTPS providers', () => {
    expect(assertSafeProviderUrl('https://api.example.com/v1').hostname).toBe(
      'api.example.com'
    )
  })

  it('allows HTTP only for loopback endpoints', () => {
    expect(assertSafeProviderUrl('http://127.0.0.1:11434').port).toBe('11434')
    expect(() => assertSafeProviderUrl('http://api.example.com')).toThrow(
      /require HTTPS/
    )
  })

  it('rejects embedded URL credentials', () => {
    expect(() => assertSafeProviderUrl('https://key@example.com/v1')).toThrow(
      /must not be embedded/
    )
  })

  it('preserves the base path and merges remote OpenAI models with curated models', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [{ id: 'remote-model' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    )
    vi.stubGlobal('fetch', fetchMock)
    const provider = createDefaultSettings().providers.openai

    const result = await discoverProviderModels(provider, 'test-key')

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://api.openai.com/v1/models'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-key'
        })
      })
    )
    expect(result.models).toContain('gpt-5.6-terra')
    expect(result.models).toContain('remote-model')
    expect(result.source).toBe('remote')
  })

  it('parses Google and Ollama model response shapes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ models: [{ name: 'models/gemini-test' }] }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' }
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ models: [{ name: 'local-test:latest' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      )
    vi.stubGlobal('fetch', fetchMock)
    const defaults = createDefaultSettings()

    const google = await discoverProviderModels(
      defaults.providers.google,
      'google-key'
    )
    const ollama = await discoverProviderModels(defaults.providers.ollama)

    expect(google.models).toContain('gemini-test')
    expect(ollama.models).toContain('local-test:latest')
  })

  it('returns curated models when a provider has no discovery endpoint', async () => {
    const result = await discoverProviderModels(
      createDefaultSettings().providers.deepgram,
      'test-key'
    )

    expect(result.source).toBe('curated')
    expect(result.models).toContain('nova-3')
  })

  it('fails validation locally when a required credential is missing', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const result = await validateProviderConnection(
      createDefaultSettings().providers.cerebras
    )

    expect(result.ok).toBe(false)
    expect(result.message).toContain('CEREBRAS_API_KEY')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports provider HTTP failures without leaking credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('{}', {
          status: 401,
          headers: { 'content-type': 'application/json' }
        })
      )
    )

    const result = await validateProviderConnection(
      createDefaultSettings().providers.openai,
      'super-secret'
    )

    expect(result.ok).toBe(false)
    expect(result.message).toBe('Provider returned HTTP 401.')
    expect(result.message).not.toContain('super-secret')
  })
})
