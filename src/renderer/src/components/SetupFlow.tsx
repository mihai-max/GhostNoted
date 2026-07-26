import { useMemo, useState } from 'react'
import { PROVIDER_IDS, type ProviderId } from '@shared/config/provider-ids'
import { PROVIDER_REGISTRY } from '@shared/config/provider-registry'
import type {
  ConfigSnapshot,
  ProviderCapability
} from '@shared/config/types'
import { useConfigStore } from '../store/config-store'

const STEPS = ['Welcome', 'Assistant', 'Transcription', 'Privacy', 'Review'] as const
type SetupMode = 'local' | 'cloud'
type CredentialDrafts = Partial<Record<ProviderId, string>>

const providersFor = (
  capability: ProviderCapability,
  mode: SetupMode
): ProviderId[] =>
  PROVIDER_IDS.filter((providerId) => {
    const definition = PROVIDER_REGISTRY[providerId]
    return (
      definition.capabilities.includes(capability) &&
      (mode === 'local'
        ? definition.auth === 'none'
        : definition.auth !== 'none')
    )
  })

const modelField = (capability: ProviderCapability) =>
  capability === 'llm' ? 'llmModel' : 'transcriptionModel'

const ProviderSetup = ({
  capability,
  mode,
  providerId,
  credential,
  onModeChange,
  onProviderChange,
  onCredentialChange,
  onTest
}: {
  capability: ProviderCapability
  mode: SetupMode
  providerId: ProviderId
  credential: string
  onModeChange(mode: SetupMode): void
  onProviderChange(providerId: ProviderId): void
  onCredentialChange(value: string): void
  onTest(): Promise<void>
}) => {
  const snapshot = useConfigStore((state) => state.snapshot)
  const draft = useConfigStore((state) => state.drafts[providerId])
  const discoveredModels = useConfigStore(
    (state) => state.discoveredModels[providerId]
  )
  const validation = useConfigStore((state) => state.validation[providerId])
  const busy = useConfigStore((state) => state.busy[providerId] ?? false)
  const updateDraft = useConfigStore((state) => state.updateDraft)
  const providerIds = providersFor(capability, mode)
  const definition = PROVIDER_REGISTRY[providerId]
  const field = modelField(capability)
  const models = useMemo(
    () =>
      [
        ...(discoveredModels ?? []),
        ...definition.models
          .filter((model) => model.capability === capability)
          .map((model) => model.id)
      ].filter((model, index, all) => all.indexOf(model) === index),
    [capability, definition.models, discoveredModels]
  )

  if (!snapshot || !draft) return null

  return (
    <div className="setup-provider">
      <div className="setup-segment" aria-label="Provider location">
        <button
          className={mode === 'local' ? 'is-active' : ''}
          onClick={() => onModeChange('local')}
          type="button"
        >
          On this device
        </button>
        <button
          className={mode === 'cloud' ? 'is-active' : ''}
          onClick={() => onModeChange('cloud')}
          type="button"
        >
          Cloud
        </button>
      </div>

      <div className="setup-provider-grid">
        {providerIds.map((id) => {
          const provider = PROVIDER_REGISTRY[id]
          return (
            <button
              className={`setup-provider-choice ${
                providerId === id ? 'is-selected' : ''
              }`}
              key={id}
              onClick={() => onProviderChange(id)}
              type="button"
            >
              <span>{provider.name.slice(0, 2).toUpperCase()}</span>
              <strong>{provider.name}</strong>
              <small>{provider.description}</small>
            </button>
          )
        })}
      </div>

      <div className="setup-form">
        <label className="setup-field setup-field--wide">
          <span>Endpoint</span>
          <input
            aria-label={`${definition.name} endpoint`}
            onChange={(event) =>
              updateDraft(providerId, { baseUrl: event.target.value })
            }
            spellCheck={false}
            type="url"
            value={draft.baseUrl}
          />
        </label>

        <label className="setup-field">
          <span>Model</span>
          <select
            aria-label={`${definition.name} ${capability} model`}
            onChange={(event) =>
              updateDraft(providerId, { [field]: event.target.value })
            }
            value={draft[field] ?? ''}
          >
            {models.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </label>

        <label className="setup-field">
          <span>Request timeout</span>
          <select
            aria-label={`${definition.name} request timeout`}
            onChange={(event) =>
              updateDraft(providerId, {
                timeoutMs: Number(event.target.value)
              })
            }
            value={draft.timeoutMs}
          >
            <option value={10_000}>10 seconds</option>
            <option value={20_000}>20 seconds</option>
            <option value={60_000}>60 seconds</option>
            <option value={120_000}>120 seconds</option>
          </select>
        </label>

        {definition.auth !== 'none' && (
          <label className="setup-field setup-field--wide">
            <span>
              API key
              <em>{snapshot.providers[providerId].credentialSource}</em>
            </span>
            <input
              aria-label={`${definition.name} API key`}
              autoComplete="off"
              onChange={(event) => onCredentialChange(event.target.value)}
              placeholder={
                snapshot.providers[providerId].credentialSource === 'missing'
                  ? `Enter ${definition.apiKeyEnv ?? 'provider'} key`
                  : 'Leave blank to keep the current key'
              }
              type="password"
              value={credential}
            />
            <small>
              Keys go directly to the encrypted desktop vault and never enter
              renderer configuration state.
            </small>
          </label>
        )}
      </div>

      <div className="setup-connection">
        <div>
          <span
            className={`connection-dot ${
              validation
                ? validation.ok
                  ? 'is-online'
                  : 'is-offline'
                : ''
            }`}
          />
          <p>
            <strong>
              {validation
                ? validation.ok
                  ? 'Connection ready'
                  : 'Connection needs attention'
                : 'Not tested yet'}
            </strong>
            <small>
              {validation?.message ??
                'Save the configuration and check the live provider endpoint.'}
            </small>
          </p>
        </div>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => void onTest()}
          type="button"
        >
          {busy ? 'Checking…' : 'Save & test'}
        </button>
      </div>
    </div>
  )
}

export const SetupFlow = ({
  snapshot,
  canClose,
  onClose
}: {
  snapshot: ConfigSnapshot
  canClose: boolean
  onClose(): void
}) => {
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<SetupMode>(
    PROVIDER_REGISTRY[snapshot.selectedLlmProvider].auth === 'none'
      ? 'local'
      : 'cloud'
  )
  const [llmMode, setLlmMode] = useState<SetupMode>(mode)
  const [transcriptionMode, setTranscriptionMode] = useState<SetupMode>(
    PROVIDER_REGISTRY[snapshot.selectedTranscriptionProvider].auth === 'none'
      ? 'local'
      : 'cloud'
  )
  const [llmProvider, setLlmProvider] = useState<ProviderId>(
    snapshot.selectedLlmProvider
  )
  const [transcriptionProvider, setTranscriptionProvider] =
    useState<ProviderId>(snapshot.selectedTranscriptionProvider)
  const [credentials, setCredentials] = useState<CredentialDrafts>({})
  const [finishing, setFinishing] = useState(false)

  const error = useConfigStore((state) => state.error)
  const clearError = useConfigStore((state) => state.clearError)
  const updateDraft = useConfigStore((state) => state.updateDraft)
  const saveProvider = useConfigStore((state) => state.saveProvider)
  const selectProvider = useConfigStore((state) => state.selectProvider)
  const setApiKey = useConfigStore((state) => state.setApiKey)
  const validateProvider = useConfigStore((state) => state.validateProvider)
  const discoverModels = useConfigStore((state) => state.discoverModels)
  const patchPrivacy = useConfigStore((state) => state.patchPrivacy)
  const patchOverlay = useConfigStore((state) => state.patchOverlay)
  const completeSetup = useConfigStore((state) => state.completeSetup)

  const chooseMode = (nextMode: SetupMode) => {
    setMode(nextMode)
    setLlmMode(nextMode)
    setTranscriptionMode(nextMode)
    setLlmProvider(nextMode === 'local' ? 'ollama' : 'openrouter')
    setTranscriptionProvider(nextMode === 'local' ? 'whispercpp' : 'deepgram')
  }

  const changeLlmMode = (nextMode: SetupMode) => {
    setLlmMode(nextMode)
    setLlmProvider(providersFor('llm', nextMode)[0])
  }

  const changeTranscriptionMode = (nextMode: SetupMode) => {
    setTranscriptionMode(nextMode)
    setTranscriptionProvider(providersFor('transcription', nextMode)[0])
  }

  const saveRoute = async (
    capability: ProviderCapability,
    providerId: ProviderId,
    testConnection: boolean
  ) => {
    clearError()
    updateDraft(providerId, { enabled: true })
    await saveProvider(providerId)
    if (useConfigStore.getState().error) return false

    const credential = credentials[providerId]?.trim()
    if (credential) {
      await setApiKey(providerId, credential)
      if (useConfigStore.getState().error) return false
      setCredentials((current) => ({ ...current, [providerId]: '' }))
    }

    if (
      capability === 'transcription' &&
      PROVIDER_REGISTRY[providerId].auth !== 'none' &&
      !useConfigStore.getState().snapshot?.privacy.cloudAudioOptIn
    ) {
      await patchPrivacy({ cloudAudioOptIn: true })
      if (useConfigStore.getState().error) return false
    }

    await selectProvider(capability, providerId)
    if (useConfigStore.getState().error) return false

    if (testConnection) {
      await discoverModels(providerId)
      clearError()
      await validateProvider(providerId)
      return Boolean(useConfigStore.getState().validation[providerId]?.ok)
    }

    return true
  }

  const finish = async () => {
    setFinishing(true)
    const completed = await completeSetup()
    setFinishing(false)
    if (completed) onClose()
  }

  const continueFromProvider = async (
    capability: ProviderCapability,
    providerId: ProviderId
  ) => {
    if (await saveRoute(capability, providerId, false)) {
      setStep((current) => Math.min(current + 1, STEPS.length - 1))
    }
  }

  const activeSnapshot = useConfigStore((state) => state.snapshot) ?? snapshot
  const llm = PROVIDER_REGISTRY[activeSnapshot.selectedLlmProvider]
  const transcription =
    PROVIDER_REGISTRY[activeSnapshot.selectedTranscriptionProvider]
  const cloudTranscription =
    PROVIDER_REGISTRY[transcriptionProvider].auth !== 'none'

  return (
    <main className="setup-shell">
      <header className="setup-header">
        <span className="brand-orb">G</span>
        <div className="setup-progress" aria-label="Setup progress">
          {STEPS.map((label, index) => (
            <span
              className={`${index === step ? 'is-current' : ''} ${
                index < step ? 'is-complete' : ''
              }`}
              key={label}
            >
              <i>{index < step ? '✓' : index + 1}</i>
              {label}
            </span>
          ))}
        </div>
        {canClose ? (
          <button className="text-button" onClick={onClose} type="button">
            Close
          </button>
        ) : (
          <span className="setup-header-spacer" />
        )}
      </header>

      <section className="setup-card">
        {step === 0 && (
          <>
            <div className="setup-copy">
              <p className="eyebrow">First-run configuration</p>
              <h1>Set up GhostNoted</h1>
              <p>
                Choose where meeting intelligence runs. You can change every
                route later, and cloud audio remains off until you explicitly
                allow it.
              </p>
            </div>

            <div className="setup-mode-grid">
              <button
                className={mode === 'local' ? 'is-selected' : ''}
                onClick={() => chooseMode('local')}
                type="button"
              >
                <span className="setup-mode-icon">⌂</span>
                <strong>Private on-device</strong>
                <small>
                  Ollama and whisper.cpp. No API key, no cloud audio, works
                  offline after local models are installed.
                </small>
                <em>Recommended</em>
              </button>
              <button
                className={mode === 'cloud' ? 'is-selected' : ''}
                onClick={() => chooseMode('cloud')}
                type="button"
              >
                <span className="setup-mode-icon">↗</span>
                <strong>Fast cloud providers</strong>
                <small>
                  Use OpenRouter, OpenAI, Groq, Cerebras, Gemini, or Deepgram
                  with credentials stored in the encrypted vault.
                </small>
                <em>Lowest latency</em>
              </button>
            </div>

            <div className="setup-note">
              <span>✓</span>
              <p>
                <strong>Safe defaults are always available.</strong>
                Capture protection, transcript storage off, and redaction
                before cloud are enabled from the start.
              </p>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="setup-copy">
              <p className="eyebrow">Step 2 of 5</p>
              <h1>Choose the assistant model</h1>
              <p>
                This model creates suggestions, summaries, and answers. The
                compact save-and-test interaction is adapted from free-cluely.
              </p>
            </div>
            <ProviderSetup
              capability="llm"
              credential={credentials[llmProvider] ?? ''}
              mode={llmMode}
              onCredentialChange={(value) =>
                setCredentials((current) => ({
                  ...current,
                  [llmProvider]: value
                }))
              }
              onModeChange={changeLlmMode}
              onProviderChange={setLlmProvider}
              onTest={() => saveRoute('llm', llmProvider, true).then(() => {})}
              providerId={llmProvider}
            />
          </>
        )}

        {step === 2 && (
          <>
            <div className="setup-copy">
              <p className="eyebrow">Step 3 of 5</p>
              <h1>Choose transcription</h1>
              <p>
                Speech-to-text can remain completely local or use a cloud
                service after explicit consent.
              </p>
            </div>
            <ProviderSetup
              capability="transcription"
              credential={credentials[transcriptionProvider] ?? ''}
              mode={transcriptionMode}
              onCredentialChange={(value) =>
                setCredentials((current) => ({
                  ...current,
                  [transcriptionProvider]: value
                }))
              }
              onModeChange={changeTranscriptionMode}
              onProviderChange={setTranscriptionProvider}
              onTest={() =>
                saveRoute('transcription', transcriptionProvider, true).then(
                  () => {}
                )
              }
              providerId={transcriptionProvider}
            />
            {cloudTranscription && (
              <label className="setup-consent">
                <input
                  checked={activeSnapshot.privacy.cloudAudioOptIn}
                  onChange={(event) =>
                    void patchPrivacy({
                      cloudAudioOptIn: event.target.checked
                    })
                  }
                  type="checkbox"
                />
                <span>
                  <strong>Allow audio to be sent to this cloud provider</strong>
                  <small>
                    Required for cloud transcription. Turning it off later
                    immediately restores whisper.cpp.
                  </small>
                </span>
              </label>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <div className="setup-copy">
              <p className="eyebrow">Step 4 of 5</p>
              <h1>Set your privacy boundary</h1>
              <p>
                These controls apply immediately and remain available in
                Settings.
              </p>
            </div>
            <div className="setup-settings">
              <label>
                <span>
                  <strong>Capture protection</strong>
                  <small>Ask the OS to exclude the overlay from capture.</small>
                </span>
                <input
                  checked={activeSnapshot.overlay.captureProtection}
                  className="native-toggle"
                  onChange={(event) =>
                    void patchOverlay({
                      captureProtection: event.target.checked
                    })
                  }
                  type="checkbox"
                />
              </label>
              <label>
                <span>
                  <strong>Click-through overlay</strong>
                  <small>Pointer input passes to the app underneath.</small>
                </span>
                <input
                  checked={activeSnapshot.overlay.clickThrough}
                  className="native-toggle"
                  onChange={(event) =>
                    void patchOverlay({ clickThrough: event.target.checked })
                  }
                  type="checkbox"
                />
              </label>
              <label>
                <span>
                  <strong>Redact before cloud</strong>
                  <small>Remove obvious sensitive fields before analysis.</small>
                </span>
                <input
                  checked={activeSnapshot.privacy.redactBeforeCloud}
                  className="native-toggle"
                  onChange={(event) =>
                    void patchPrivacy({
                      redactBeforeCloud: event.target.checked
                    })
                  }
                  type="checkbox"
                />
              </label>
              <label>
                <span>
                  <strong>Store transcripts</strong>
                  <small>Off means meeting text is not persisted.</small>
                </span>
                <input
                  checked={activeSnapshot.privacy.storeTranscripts}
                  className="native-toggle"
                  onChange={(event) =>
                    void patchPrivacy({
                      storeTranscripts: event.target.checked
                    })
                  }
                  type="checkbox"
                />
              </label>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className="setup-copy">
              <p className="eyebrow">Ready</p>
              <h1>Your routes are configured</h1>
              <p>
                Finish setup to open Settings. Connection checks can be
                repeated at any time.
              </p>
            </div>
            <div className="setup-review">
              <div>
                <span>✦</span>
                <p>
                  <small>Assistant</small>
                  <strong>{llm.name}</strong>
                  <em>
                    {
                      activeSnapshot.providers[
                        activeSnapshot.selectedLlmProvider
                      ].llmModel
                    }
                  </em>
                </p>
                <b>
                  {activeSnapshot.providers[activeSnapshot.selectedLlmProvider]
                    .credentialSource === 'missing' &&
                  llm.auth !== 'none'
                    ? 'Key needed'
                    : 'Ready'}
                </b>
              </div>
              <div>
                <span>≋</span>
                <p>
                  <small>Transcription</small>
                  <strong>{transcription.name}</strong>
                  <em>
                    {
                      activeSnapshot.providers[
                        activeSnapshot.selectedTranscriptionProvider
                      ].transcriptionModel
                    }
                  </em>
                </p>
                <b>
                  {activeSnapshot.providers[
                    activeSnapshot.selectedTranscriptionProvider
                  ].credentialSource === 'missing' &&
                  transcription.auth !== 'none'
                    ? 'Key needed'
                    : 'Ready'}
                </b>
              </div>
              <div>
                <span>⌘</span>
                <p>
                  <small>Overlay</small>
                  <strong>
                    {activeSnapshot.overlay.captureProtection
                      ? 'Capture protection on'
                      : 'Capture protection off'}
                  </strong>
                  <em>Ctrl/Cmd + Shift + O to show or hide</em>
                </p>
                <b>Ready</b>
              </div>
            </div>
          </>
        )}

        {error && <div className="global-error setup-error">{error}</div>}

        <footer className="setup-actions">
          <div>
            {step > 0 && (
              <button
                className="secondary-button"
                onClick={() => {
                  clearError()
                  setStep((current) => current - 1)
                }}
                type="button"
              >
                Back
              </button>
            )}
            {step === 0 && !canClose && (
              <button
                className="text-button"
                disabled={finishing}
                onClick={() => void finish()}
                type="button"
              >
                Use local defaults
              </button>
            )}
          </div>
          {step === 0 && (
            <button
              className="filled-button setup-primary"
              onClick={() => setStep(1)}
              type="button"
            >
              Continue
            </button>
          )}
          {step === 1 && (
            <button
              className="filled-button setup-primary"
              onClick={() =>
                void continueFromProvider('llm', llmProvider)
              }
              type="button"
            >
              Save and continue
            </button>
          )}
          {step === 2 && (
            <button
              className="filled-button setup-primary"
              disabled={
                cloudTranscription &&
                !activeSnapshot.privacy.cloudAudioOptIn
              }
              onClick={() =>
                void continueFromProvider(
                  'transcription',
                  transcriptionProvider
                )
              }
              type="button"
            >
              Save and continue
            </button>
          )}
          {step === 3 && (
            <button
              className="filled-button setup-primary"
              onClick={() => setStep(4)}
              type="button"
            >
              Review setup
            </button>
          )}
          {step === 4 && (
            <button
              className="filled-button setup-primary"
              disabled={finishing}
              onClick={() => void finish()}
              type="button"
            >
              {finishing ? 'Finishing…' : 'Finish setup'}
            </button>
          )}
        </footer>
      </section>
    </main>
  )
}
