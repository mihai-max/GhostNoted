import type { ProviderId } from '@shared/config/provider-ids'
import { getProviderDefinition } from '@shared/config/provider-registry'
import type { CredentialSource, ProviderSettings } from '@shared/config/types'
import type { SecretVault } from '../security/secret-vault'

export class EnvironmentManager {
  constructor(private readonly vault: Pick<SecretVault, 'getSecret'>) {}

  getEffectiveBaseUrl(providerId: ProviderId, settings: ProviderSettings): string {
    const definition = getProviderDefinition(providerId)
    const environmentValue = definition.baseUrlEnv
      ? process.env[definition.baseUrlEnv]?.trim()
      : undefined

    return environmentValue || settings.baseUrl
  }

  async getCredential(
    providerId: ProviderId
  ): Promise<{ value?: string; source: CredentialSource }> {
    const definition = getProviderDefinition(providerId)
    if (definition.auth === 'none') return { source: 'not-required' }

    const environmentValue = definition.apiKeyEnv
      ? process.env[definition.apiKeyEnv]?.trim()
      : undefined

    if (environmentValue) {
      return { value: environmentValue, source: 'environment' }
    }

    const vaultValue = await this.vault.getSecret(providerId)
    return vaultValue
      ? { value: vaultValue, source: 'vault' }
      : { source: 'missing' }
  }
}
