import { useEffect, useState } from 'react'
import type { OverlayRuntimeState } from '@shared/config/types'

export const Overlay = () => {
  const [state, setState] = useState<OverlayRuntimeState>()

  useEffect(() => {
    if (!window.meetingAssistant) return
    void window.meetingAssistant.getOverlayState().then(setState).catch(() => {
      setState(undefined)
    })
    return window.meetingAssistant.onOverlayStateChanged(setState)
  }, [])

  return (
    <main className="liquid-overlay" aria-label="GhostNoted floating overlay">
      <div className="listening-orb">
        <span />
      </div>
      <div className="overlay-copy">
        <strong>GhostNoted</strong>
        <span>
          {state?.captureProtection.level === 'enforced'
            ? 'Listening locally · protected'
            : 'Listening locally · best effort'}
        </span>
      </div>
      <div className="waveform" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => (
          <i key={index} style={{ animationDelay: `${index * -70}ms` }} />
        ))}
      </div>
      <div className="shortcut-hint">
        <kbd>Ctrl ⇧ Space</kbd>
      </div>
    </main>
  )
}
