import { useEffect, useState } from 'react'
import { PROVIDER_IDS } from '@shared/config/provider-ids'
import { PROVIDER_REGISTRY } from '@shared/config/provider-registry'
import type { OverlayRuntimeState } from '@shared/config/types'
import { useConfigStore } from '../store/config-store'
import { ProviderCard } from './ProviderCard'
import { SetupFlow } from './SetupFlow'

const Icon = ({
  children,
  label
}: {
  children: React.ReactNode
  label: string
}) => (
  <a className="rail-button" href={`#${label.toLowerCase()}`} title={label}>
    {children}
  </a>
)

export const Dashboard = () => {
  const snapshot = useConfigStore((state) => state.snapshot)
  const loading = useConfigStore((state) => state.loading)
  const error = useConfigStore((state) => state.error)
  const initialize = useConfigStore((state) => state.initialize)
  const patchOverlay = useConfigStore((state) => state.patchOverlay)
  const patchPrivacy = useConfigStore((state) => state.patchPrivacy)
  const [overlayState, setOverlayState] = useState<OverlayRuntimeState>()
  const [setupOpen, setSetupOpen] = useState(false)

  useEffect(() => {
    void initialize()
    if (!window.meetingAssistant) return
    void window.meetingAssistant
      .getOverlayState()
      .then(setOverlayState)
      .catch(() => setOverlayState(undefined))
    return window.meetingAssistant.onOverlayStateChanged(setOverlayState)
  }, [initialize])

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="brand-orb">G</div>
        <p>Opening GhostNoted…</p>
      </main>
    )
  }

  if (!snapshot) {
    return (
      <main className="fatal-screen">
        <div className="brand-orb">G</div>
        <h1>GhostNoted could not start</h1>
        <p>
          {error ??
            'The secure desktop bridge is unavailable. Restart the app or reinstall the current build.'}
        </p>
        <button className="filled-button" onClick={() => void initialize()}>
          Try again
        </button>
      </main>
    )
  }

  const llm = PROVIDER_REGISTRY[snapshot.selectedLlmProvider]
  const transcription =
    PROVIDER_REGISTRY[snapshot.selectedTranscriptionProvider]
  const protection = overlayState?.captureProtection

  if (!snapshot.setup.completed || setupOpen) {
    return (
      <SetupFlow
        canClose={snapshot.setup.completed}
        onClose={() => setSetupOpen(false)}
        snapshot={snapshot}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className="rail" aria-label="GhostNoted navigation">
        <span className="brand-orb">G</span>
        <nav>
          <Icon label="Overview">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5.5h16v13H4zM8 9h8M8 13h5" />
            </svg>
          </Icon>
          <Icon label="Overlay">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="M7 15h10" />
            </svg>
          </Icon>
          <Icon label="Providers">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="7" cy="7" r="2.5" />
              <circle cx="17" cy="7" r="2.5" />
              <circle cx="12" cy="17" r="2.5" />
              <path d="m9 8.5 2 6M15 8.5l-2 6M9.5 7h5" />
            </svg>
          </Icon>
          <Icon label="Privacy">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3 20 6.5v5.2c0 4.7-3.2 8-8 9.3-4.8-1.3-8-4.6-8-9.3V6.5L12 3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </Icon>
        </nav>
        <span className="rail-status" title="Local-first privacy is active" />
      </aside>

      <main className="dashboard">
        <section className="content-column">
          <header className="page-header" id="overview">
            <div>
              <p className="eyebrow">GhostNoted</p>
              <h1>Settings</h1>
              <p className="page-intro">
                Private meeting intelligence with explicit routing.
              </p>
            </div>
            <div className="page-header-actions">
              <button
                className="secondary-button"
                onClick={() => setSetupOpen(true)}
                type="button"
              >
                Run setup
              </button>
              <span className="privacy-badge">
                <i />
                Local-first
              </span>
            </div>
          </header>

          {error && <div className="global-error">{error}</div>}

          <section className="section-block">
            <div className="section-heading">
              <div>
                <h2>Active routes</h2>
                <p>The services used when a meeting starts.</p>
              </div>
            </div>

            <div className="route-list">
              <div className="route-row">
                <span className="route-icon">✦</span>
                <div>
                  <strong>{llm.name}</strong>
                  <span>
                    {snapshot.providers[snapshot.selectedLlmProvider].llmModel}
                  </span>
                </div>
                <em>Language</em>
              </div>
              <div className="route-row">
                <span className="route-icon">≋</span>
                <div>
                  <strong>{transcription.name}</strong>
                  <span>
                    {
                      snapshot.providers[snapshot.selectedTranscriptionProvider]
                        .transcriptionModel
                    }
                  </span>
                </div>
                <em>Transcription</em>
              </div>
            </div>
          </section>

          <section className="section-block" id="overlay">
            <div className="section-heading">
              <div>
                <h2>Overlay</h2>
                <p>
                  A compact answer bar that stays above the current conversation.
                </p>
              </div>
              <span
                className={`protection-badge protection-badge--${
                  protection?.level ?? 'unsupported'
                }`}
              >
                {protection?.level ?? 'checking'}
              </span>
            </div>

            <div className="settings-list">
              <label className="setting-row">
                <span>
                  <strong>Show overlay</strong>
                  <small>Toggle with Ctrl/Cmd + Shift + O</small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.overlay.visible}
                  onChange={(event) =>
                    void patchOverlay({ visible: event.target.checked })
                  }
                />
              </label>
              <label className="setting-row">
                <span>
                  <strong>Click-through</strong>
                  <small>Let pointer input pass to the app underneath</small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.overlay.clickThrough}
                  onChange={(event) =>
                    void patchOverlay({ clickThrough: event.target.checked })
                  }
                />
              </label>
              <label className="setting-row">
                <span>
                  <strong>Capture protection</strong>
                  <small>{protection?.mechanism ?? 'Reading OS capability…'}</small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.overlay.captureProtection}
                  onChange={(event) =>
                    void patchOverlay({
                      captureProtection: event.target.checked
                    })
                  }
                />
              </label>
            </div>

            {protection?.detail && (
              <p className="supporting-note">{protection.detail}</p>
            )}
          </section>

          {snapshot.storageBackend.warning && (
            <section className="warning-card">
              <span>!</span>
              <div>
                <strong>Credential storage needs attention</strong>
                <p>{snapshot.storageBackend.warning}</p>
              </div>
            </section>
          )}

          <section className="section-block" id="privacy">
            <div className="section-heading">
              <div>
                <h2>Privacy</h2>
                <p>Cloud audio is always opt-in and reversible.</p>
              </div>
            </div>

            <div className="settings-list">
              <label className="setting-row">
                <span>
                  <strong>Allow cloud transcription</strong>
                  <small>
                    Required before audio can be routed to OpenAI, Groq, or
                    Deepgram
                  </small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.privacy.cloudAudioOptIn}
                  onChange={(event) =>
                    void patchPrivacy({
                      cloudAudioOptIn: event.target.checked
                    })
                  }
                />
              </label>
              <label className="setting-row">
                <span>
                  <strong>Redact before cloud</strong>
                  <small>Remove obvious sensitive fields before remote analysis</small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.privacy.redactBeforeCloud}
                  onChange={(event) =>
                    void patchPrivacy({
                      redactBeforeCloud: event.target.checked
                    })
                  }
                />
              </label>
              <label className="setting-row">
                <span>
                  <strong>Store transcripts</strong>
                  <small>Off keeps transcript persistence disabled</small>
                </span>
                <input
                  className="native-toggle"
                  type="checkbox"
                  checked={snapshot.privacy.storeTranscripts}
                  onChange={(event) =>
                    void patchPrivacy({
                      storeTranscripts: event.target.checked
                    })
                  }
                />
              </label>
            </div>
          </section>

          <section className="section-block" id="providers">
            <div className="section-heading">
              <div>
                <h2>Providers</h2>
                <p>Expand a provider to configure, test, or make it active.</p>
              </div>
              <span className="catalog-date">Catalog · Jul 2026</span>
            </div>

            <div className="provider-list">
              {PROVIDER_IDS.map((providerId) => (
                <ProviderCard providerId={providerId} key={providerId} />
              ))}
            </div>
          </section>

          <footer className="app-footer">
            <span>GhostNoted 0.1.1</span>
            <span>Settings and secrets stay on this device.</span>
          </footer>
        </section>
      </main>
    </div>
  )
}
