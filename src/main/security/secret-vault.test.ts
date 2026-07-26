import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let encryptionAvailable = true

vi.mock('electron', () => ({
  app: { getPath: () => tmpdir() },
  safeStorage: {
    isEncryptionAvailable: () => encryptionAvailable,
    getSelectedStorageBackend: () => 'kwallet6',
    encryptString: (value: string) => Buffer.from(`encrypted:${value}`, 'utf8'),
    decryptString: (value: Buffer) =>
      value.toString('utf8').replace(/^encrypted:/, '')
  }
}))

import { SecretVault } from './secret-vault'

let testDirectory = ''
let vaultPath = ''

beforeEach(async () => {
  encryptionAvailable = true
  testDirectory = await mkdtemp(join(tmpdir(), 'ghostnoted-vault-'))
  vaultPath = join(testDirectory, 'vault.json')
})

afterEach(async () => {
  await rm(testDirectory, { recursive: true, force: true })
})

describe('secret vault', () => {
  it('encrypts secrets at rest and can remove them', async () => {
    const vault = new SecretVault(vaultPath)
    await vault.setSecret('openai', 'plain-secret')

    expect(await vault.hasSecret('openai')).toBe(true)
    expect(await vault.getSecret('openai')).toBe('plain-secret')
    expect(await readFile(vaultPath, 'utf8')).not.toContain('plain-secret')

    await vault.deleteSecret('openai')
    expect(await vault.hasSecret('openai')).toBe(false)
  })

  it('refuses to save when secure storage is unavailable', async () => {
    encryptionAvailable = false
    const vault = new SecretVault(vaultPath)

    await expect(vault.setSecret('openai', 'secret')).rejects.toThrow(
      /unavailable/
    )
  })
})
