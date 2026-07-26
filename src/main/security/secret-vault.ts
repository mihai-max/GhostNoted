import { app, safeStorage } from 'electron'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ProviderId } from '@shared/config/provider-ids'

interface VaultFile {
  version: 1
  encrypted: Partial<Record<ProviderId, string>>
}

const EMPTY_VAULT: VaultFile = { version: 1, encrypted: {} }

export class SecretVault {
  private readonly filePath: string
  private cache: VaultFile | undefined

  constructor(filePath = join(app.getPath('userData'), 'secrets.v1.json')) {
    this.filePath = filePath
  }

  getStorageBackend(): {
    encryptionAvailable: boolean
    name: string
    warning?: string
  } {
    const encryptionAvailable = safeStorage.isEncryptionAvailable()
    const name =
      process.platform === 'linux' && encryptionAvailable
        ? safeStorage.getSelectedStorageBackend()
        : encryptionAvailable
          ? 'os-protected'
          : 'unavailable'

    const weakLinuxBackend = process.platform === 'linux' && name === 'basic_text'

    return {
      encryptionAvailable: encryptionAvailable && !weakLinuxBackend,
      name,
      warning: !encryptionAvailable
        ? 'OS credential encryption is unavailable. Use environment variables; keys will not be saved.'
        : weakLinuxBackend
          ? 'The Linux session selected Electron basic_text storage. Use a desktop keyring or environment variables; vault writes are disabled.'
          : undefined
    }
  }

  async hasSecret(providerId: ProviderId): Promise<boolean> {
    const vault = await this.read()
    return Boolean(vault.encrypted[providerId])
  }

  async getSecret(providerId: ProviderId): Promise<string | undefined> {
    const encrypted = (await this.read()).encrypted[providerId]
    if (!encrypted || !safeStorage.isEncryptionAvailable()) return undefined

    try {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
    } catch {
      return undefined
    }
  }

  async setSecret(providerId: ProviderId, secret: string): Promise<void> {
    const storage = this.getStorageBackend()
    if (!storage.encryptionAvailable) {
      throw new Error(storage.warning ?? 'Secure credential storage is unavailable.')
    }

    const vault = await this.read()
    vault.encrypted[providerId] = safeStorage.encryptString(secret).toString('base64')
    await this.write(vault)
  }

  async deleteSecret(providerId: ProviderId): Promise<void> {
    const vault = await this.read()
    delete vault.encrypted[providerId]
    await this.write(vault)
  }

  private async read(): Promise<VaultFile> {
    if (this.cache) return structuredClone(this.cache)

    try {
      const parsed = JSON.parse(await readFile(this.filePath, 'utf8')) as VaultFile
      this.cache =
        parsed.version === 1 && parsed.encrypted && typeof parsed.encrypted === 'object'
          ? parsed
          : structuredClone(EMPTY_VAULT)
    } catch {
      this.cache = structuredClone(EMPTY_VAULT)
    }

    return structuredClone(this.cache)
  }

  private async write(vault: VaultFile): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporaryPath = `${this.filePath}.tmp`
    await writeFile(temporaryPath, JSON.stringify(vault), {
      encoding: 'utf8',
      mode: 0o600
    })
    await rename(temporaryPath, this.filePath)
    this.cache = structuredClone(vault)
  }
}
