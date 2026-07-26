import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => tmpdir() }
}))

import { SettingsRepository } from './settings-repository'

let testDirectory = ''
let settingsPath = ''

beforeEach(async () => {
  testDirectory = await mkdtemp(join(tmpdir(), 'ghostnoted-settings-'))
  settingsPath = join(testDirectory, 'settings.json')
})

afterEach(async () => {
  await rm(testDirectory, { recursive: true, force: true })
})

describe('settings repository', () => {
  it('creates complete privacy-first defaults for a missing file', async () => {
    const repository = new SettingsRepository(settingsPath)
    const settings = await repository.get()

    expect(settings.selectedLlmProvider).toBe('ollama')
    expect(settings.selectedTranscriptionProvider).toBe('whispercpp')
    expect(settings.providers.openrouter).toBeDefined()
    expect(settings.privacy.cloudAudioOptIn).toBe(false)
    expect(settings.setup.completed).toBe(false)
  })

  it('atomically persists provider, route, and overlay updates', async () => {
    const repository = new SettingsRepository(settingsPath)
    const defaults = await repository.get()

    await repository.updateProvider({
      ...defaults.providers.openrouter,
      enabled: true,
      llmModel: '~openai/gpt-latest'
    })
    await repository.updateSelectedProvider({
      capability: 'llm',
      providerId: 'openrouter'
    })
    await repository.updateOverlay({ anchor: 'bottom', opacity: 0.8 })

    const reloaded = await new SettingsRepository(settingsPath).get()
    expect(reloaded.providers.openrouter.enabled).toBe(true)
    expect(reloaded.selectedLlmProvider).toBe('openrouter')
    expect(reloaded.overlay).toMatchObject({ anchor: 'bottom', opacity: 0.8 })
    expect(await readFile(settingsPath, 'utf8')).not.toContain('apiKey')
  })

  it('recovers safely from malformed persisted JSON', async () => {
    await writeFile(settingsPath, '{broken', 'utf8')
    const settings = await new SettingsRepository(settingsPath).get()

    expect(settings.schemaVersion).toBe(1)
    expect(settings.providers.ollama.enabled).toBe(true)
  })

  it('migrates older settings and persists setup completion', async () => {
    const defaults = await new SettingsRepository(settingsPath).get()
    const { setup: _setup, ...legacySettings } = defaults
    await writeFile(settingsPath, JSON.stringify(legacySettings), 'utf8')

    const repository = new SettingsRepository(settingsPath)
    expect((await repository.get()).setup.completed).toBe(false)

    const completed = await repository.completeSetup()
    expect(completed.setup.completed).toBe(true)
    expect(completed.setup.completedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
    )
    expect(
      JSON.parse(await readFile(settingsPath, 'utf8')).setup.completed
    ).toBe(true)
  })

  it('rejects invalid overlay values', async () => {
    const repository = new SettingsRepository(settingsPath)

    await expect(repository.updateOverlay({ opacity: 2 })).rejects.toThrow()
  })

  it('rejects unsupported routes and cloud transcription without consent', async () => {
    const repository = new SettingsRepository(settingsPath)

    await expect(
      repository.updateSelectedProvider({
        capability: 'transcription',
        providerId: 'anthropic'
      })
    ).rejects.toThrow(/does not support/)

    await expect(
      repository.updateSelectedProvider({
        capability: 'transcription',
        providerId: 'deepgram'
      })
    ).rejects.toThrow(/Enable cloud audio/)
  })

  it('enables selected routes and returns to local STT when consent is revoked', async () => {
    const repository = new SettingsRepository(settingsPath)
    await repository.updatePrivacy({ cloudAudioOptIn: true })
    const cloud = await repository.updateSelectedProvider({
      capability: 'transcription',
      providerId: 'deepgram'
    })

    expect(cloud.selectedTranscriptionProvider).toBe('deepgram')
    expect(cloud.providers.deepgram.enabled).toBe(true)

    const local = await repository.updatePrivacy({ cloudAudioOptIn: false })
    expect(local.selectedTranscriptionProvider).toBe('whispercpp')
    expect(local.providers.whispercpp.enabled).toBe(true)
  })

  it('falls back to a local route when an active provider is disabled', async () => {
    const repository = new SettingsRepository(settingsPath)
    await repository.updateSelectedProvider({
      capability: 'llm',
      providerId: 'openrouter'
    })
    const settings = await repository.get()
    const updated = await repository.updateProvider({
      ...settings.providers.openrouter,
      enabled: false
    })

    expect(updated.selectedLlmProvider).toBe('ollama')
    expect(updated.providers.ollama.enabled).toBe(true)
  })
})
