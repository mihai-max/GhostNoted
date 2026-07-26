import { useMemo, useState } from 'react'
import type { ProviderId } from '@shared/config/provider-ids'
import { PROVIDER_REGISTRY } from '@shared/config/provider-registry'
import { useConfigStore } from '../store/config-store'

interface ProviderCardProps {
  providerId: ProviderId
}

const EMPTY_MODELS: string[] = []

const PROVIDER_MARKS: Record<ProviderId, string> = {
  openai: 'OA',
  openrouter: 'OR',
  anthropic: 'AN',
  google: 'G',
  xai: 'x',
  groq: 'GQ',
  cerebras: 'CB',
  ollama: 'OL',
  lmstudio: 'LM',
  llamacpp: 'L',
  deepgram: 'DG',
  whispercpp: 'W'
}

export const ProviderCard = ({ providerId }: ProviderCardProps) => {
  const definition = PROVIDER_REGISTRY[providerId]
  const snapshot = useConfigStore((state) => state.snapshot)
  const draft = useConfigStore((state) => state.drafts[providerId])
  const discovered = useConfigStore(
    (state) => state.discoveredModels[providerId] ?? EMPTY_MODELS
  )
  const validation = useConfigStore((state) => state.validation[providerId])
  const busy = useConfigStore((state) => Boolean(state.busy[providerId]))
  const updateDraft = useConfigStore((state) => state.updateDraft)
  const saveProvider = useConfigStore((state) => state.saveProvider)
  const selectProvider = useConfigStore((state) => state.selectProvider)
  const setApiKey = useConfigStore((state) => state.setApiKey)
  const deleteApiKey = useConfigStore((state) => state.deleteApiKey)
  const validateProvider = useConfigStore((state) => state.validateProvider)
  const discoverModels = useConfigStore((state) => state.discoverModels)
  const [apiKey, setApiKeyValue] = useState('')
  const [expanded, setExpanded] = useState(false)

  const modelIds = useMemo(
    () => [
      ...new Set([
        ...definition.models.map((model) => model.id),
        ...discovered
      ])
    ],
    [definition.models, discovered]
  )

  if (!snapshot || !draft) return null

  const provider = snapshot.providers[providerId]
  const isActiveLlm = snapshot.selectedLlmProvider === providerId
  const isActiveTranscription =
    snapshot.selectedTranscriptionProvider === providerId
  const needsKey = definition.auth !== 'none'

  const saveKey = async () => {
    if (!apiKey.trim()) return
    await setApiKey(providerId, apiKey.trim())
    setApiKeyValue('')
  }

  return (
    <article
      className={[
        'provider-card',
        draft.enabled ? 'is-enabled' : '',
        expanded ? 'is-expanded' : ''
      ].join(' ')}
    >
      <div className="provider-card__header">
        <span className={`provider-mark provider-mark--${providerId}`}>
          {PROVIDER_MARKS[providerId]}
        </span>

        <div className="provider-card__identity">
          <div className="provider-card__title-row">
            <h3>{definition.name}</h3>
            {isActiveLlm && <span className="route-badge">LLM</span>}
            {isActiveTranscription && <span className="route-badge">STT</span>}
          </div>
          <p>
            {draft.llmModel ?? draft.transcriptionModel ?? definition.description}
          </p>
        </div>

        <span
          className={`connection-dot ${
            validation?.ok
              ? 'is-online'
              : validation && !validation.ok
                ? 'is-offline'
                : ''
          }`}
          title={validation?.message ?? 'Connection not checked'}
        />

        <label className="switch" title="Enable provider">
          <input
            aria-label={`Enable ${definition.name}`}
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) =>
              updateDraft(providerId, { enabled: event.target.checked })
            }
          />
          <span />
        </label>

        <button
          className="disclosure-button"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Configure'} ${definition.name}`}
          onClick={() => setExpanded((value) => !value)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m7.5 5 5 5-5 5" />
          </svg>
        </button>
      </div>

      {expanded && (
        <>
          <div className="provider-card__body">
            <label className="field field--wide">
              <span>Endpoint</span>
              <input
                value={draft.baseUrl}
                spellCheck={false}
                onChange={(event) =>
                  updateDraft(providerId, { baseUrl: event.target.value })
                }
              />
            </label>

            {definition.capabilities.includes('llm') && (
              <label className="field">
                <span>Language model</span>
                <select
                  value={draft.llmModel ?? ''}
                  onChange={(event) =>
                    updateDraft(providerId, { llmModel: event.target.value })
                  }
                >
                  {modelIds.map((model) => (
                    <option value={model} key={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {definition.capabilities.includes('transcription') && (
              <label className="field">
                <span>Transcription model</span>
                <select
                  value={draft.transcriptionModel ?? ''}
                  onChange={(event) =>
                    updateDraft(providerId, {
                      transcriptionModel: event.target.value
                    })
                  }
                >
                  {modelIds.map((model) => (
                    <option value={model} key={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {needsKey && (
              <div className="credential-row">
                <label className="field field--grow">
                  <span>
                    API key
                    <em
                      className={`credential credential--${provider.credentialSource}`}
                    >
                      {provider.credentialSource}
                    </em>
                  </span>
                  <input
                    type="password"
                    value={apiKey}
                    autoComplete="off"
                    placeholder={
                      provider.credentialSource === 'missing'
                        ? definition.apiKeyEnv
                        : '••••••••••••••••'
                    }
                    onChange={(event) => setApiKeyValue(event.target.value)}
                  />
                </label>
                <button
                  className="icon-button"
                  disabled={!apiKey.trim() || busy}
                  onClick={() => void saveKey()}
                  title="Save encrypted key"
                >
                  +
                </button>
                {provider.credentialSource === 'vault' && (
                  <button
                    className="icon-button icon-button--danger"
                    disabled={busy}
                    onClick={() => void deleteApiKey(providerId)}
                    title="Remove saved key"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            {validation && (
              <p
                className={`validation-message ${
                  validation.ok ? 'is-success' : 'is-error'
                }`}
              >
                {validation.message}
                <small>{validation.latencyMs} ms</small>
              </p>
            )}
          </div>

          <div className="provider-card__footer">
            <div className="routing-actions">
              {definition.capabilities.includes('llm') && (
                <button
                  className={isActiveLlm ? 'chip chip--active' : 'chip'}
                  onClick={() => void selectProvider('llm', providerId)}
                >
                  {isActiveLlm ? 'Active LLM' : 'Use for LLM'}
                </button>
              )}
              {definition.capabilities.includes('transcription') && (
                <button
                  className={
                    isActiveTranscription ? 'chip chip--active' : 'chip'
                  }
                  onClick={() => void selectProvider('transcription', providerId)}
                >
                  {isActiveTranscription ? 'Active STT' : 'Use for STT'}
                </button>
              )}
            </div>
            <div className="provider-actions">
              <button
                className="text-button"
                disabled={busy}
                onClick={() => void discoverModels(providerId)}
              >
                Refresh models
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => void validateProvider(providerId)}
              >
                Test
              </button>
              <button
                className="filled-button"
                disabled={busy}
                onClick={() => void saveProvider(providerId)}
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </>
      )}
    </article>
  )
}
