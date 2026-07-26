import { isIP } from 'node:net'
import { getProviderDefinition } from '@shared/config/provider-registry'
import type {
  ModelDiscoveryResult,
  ProviderDefinition,
  ProviderSettings,
  ProviderValidationResult
} from '@shared/config/types'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

export const assertSafeProviderUrl = (rawUrl: string): URL => {
  const url = new URL(rawUrl)
  if (url.username || url.password) {
    throw new Error('Credentials must not be embedded in provider URLs.')
  }

  const isLoopback =
    LOCAL_HOSTNAMES.has(url.hostname.toLowerCase()) ||
    (isIP(url.hostname) === 4 && url.hostname.startsWith('127.'))

  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new Error('Remote providers require HTTPS. Plain HTTP is limited to loopback.')
  }

  return url
}

const endpointUrl = (baseUrl: string, path: string): URL => {
  const safeBase = assertSafeProviderUrl(baseUrl)
  const base = safeBase.toString().replace(/\/$/, '')
  return new URL(`${base}/${path.replace(/^\//, '')}`)
}

const requestHeaders = (
  definition: ProviderDefinition,
  credential?: string
): Record<string, string> => {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (!credential) return headers

  switch (definition.auth) {
    case 'anthropic':
      headers['x-api-key'] = credential
      headers['anthropic-version'] = '2023-06-01'
      break
    case 'google':
      headers['x-goog-api-key'] = credential
      break
    case 'deepgram':
      headers.Authorization = `Token ${credential}`
      break
    case 'bearer':
      headers.Authorization = `Bearer ${credential}`
      break
  }

  return headers
}

const fetchJson = async (
  definition: ProviderDefinition,
  settings: ProviderSettings,
  path: string,
  credential?: string
): Promise<unknown> => {
  const response = await fetch(endpointUrl(settings.baseUrl, path), {
    method: 'GET',
    headers: requestHeaders(definition, credential),
    signal: AbortSignal.timeout(settings.timeoutMs)
  })

  if (!response.ok) {
    throw new Error(`Provider returned HTTP ${response.status}.`)
  }

  const contentType = response.headers.get('content-type') ?? ''
  return contentType.includes('json') ? response.json() : {}
}

const extractModelIds = (
  definition: ProviderDefinition,
  payload: unknown
): string[] => {
  if (!payload || typeof payload !== 'object') return []
  const body = payload as Record<string, unknown>

  if (definition.responseShape === 'google') {
    const models = Array.isArray(body.models) ? body.models : []
    return models
      .map((item) => {
        const name =
          item && typeof item === 'object'
            ? (item as Record<string, unknown>).name
            : undefined
        return typeof name === 'string' ? name.replace(/^models\//, '') : undefined
      })
      .filter((id): id is string => Boolean(id))
  }

  if (definition.responseShape === 'ollama') {
    const models = Array.isArray(body.models) ? body.models : []
    return models
      .map((item) => {
        if (!item || typeof item !== 'object') return undefined
        const record = item as Record<string, unknown>
        return typeof record.name === 'string'
          ? record.name
          : typeof record.model === 'string'
            ? record.model
            : undefined
      })
      .filter((id): id is string => Boolean(id))
  }

  const candidates =
    definition.responseShape === 'lmstudio'
      ? Array.isArray(body.models)
        ? body.models
        : Array.isArray(body.data)
          ? body.data
          : []
      : Array.isArray(body.data)
        ? body.data
        : []

  return candidates
    .map((item) => {
      if (!item || typeof item !== 'object') return undefined
      const record = item as Record<string, unknown>
      for (const key of ['id', 'key', 'model', 'name']) {
        if (typeof record[key] === 'string') return record[key]
      }
      return undefined
    })
    .filter((id): id is string => Boolean(id))
}

export const discoverProviderModels = async (
  settings: ProviderSettings,
  credential?: string
): Promise<ModelDiscoveryResult> => {
  const definition = getProviderDefinition(settings.id)
  const fetchedAt = new Date().toISOString()

  if (!definition.modelsPath) {
    return {
      providerId: settings.id,
      models: definition.models.map((model) => model.id),
      source: 'curated',
      fetchedAt
    }
  }

  const payload = await fetchJson(
    definition,
    settings,
    definition.modelsPath,
    credential
  )
  const discovered = extractModelIds(definition, payload)
  const curated = definition.models.map((model) => model.id)

  return {
    providerId: settings.id,
    models: [...new Set([...curated, ...discovered])],
    source: 'remote',
    fetchedAt
  }
}

export const validateProviderConnection = async (
  settings: ProviderSettings,
  credential?: string
): Promise<ProviderValidationResult> => {
  const startedAt = performance.now()
  const definition = getProviderDefinition(settings.id)
  const checkedAt = new Date().toISOString()

  try {
    if (definition.auth !== 'none' && !credential) {
      throw new Error(`Set ${definition.apiKeyEnv ?? 'an API key'} before validating.`)
    }

    const path = definition.validationPath ?? definition.modelsPath
    if (!path) {
      assertSafeProviderUrl(settings.baseUrl)
      return {
        ok: true,
        providerId: settings.id,
        latencyMs: Math.round(performance.now() - startedAt),
        checkedAt,
        message: 'Configuration is valid; this provider has no discovery endpoint.'
      }
    }

    const payload = await fetchJson(definition, settings, path, credential)
    const modelCount = definition.modelsPath
      ? extractModelIds(definition, payload).length
      : undefined

    return {
      ok: true,
      providerId: settings.id,
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt,
      modelCount,
      message: modelCount
        ? `Connected; provider returned ${modelCount} model${modelCount === 1 ? '' : 's'}.`
        : 'Connected successfully.'
    }
  } catch (error) {
    return {
      ok: false,
      providerId: settings.id,
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt,
      message: error instanceof Error ? error.message : 'Provider validation failed.'
    }
  }
}
