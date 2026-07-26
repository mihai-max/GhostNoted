import { describe, expect, it, vi } from 'vitest'
import { applyCaptureProtection } from './capture-protection'

describe('capture protection', () => {
  it('sets the native protection flag and reports the current platform', () => {
    const setContentProtection = vi.fn()
    const result = applyCaptureProtection(
      { setContentProtection } as never,
      true
    )

    expect(setContentProtection).toHaveBeenCalledWith(true)
    expect(result.platform).toBe(process.platform)
    expect(result.level).toBe(process.platform === 'linux' ? 'best-effort' : 'enforced')
  })

  it('clearly reports disabled protection', () => {
    const setContentProtection = vi.fn()
    const result = applyCaptureProtection(
      { setContentProtection } as never,
      false
    )

    expect(setContentProtection).toHaveBeenCalledWith(false)
    expect(result.level).toBe('unsupported')
    expect(result.mechanism).toBe('disabled')
  })

  it('reports native failures without crashing window creation', () => {
    const result = applyCaptureProtection(
      {
        setContentProtection: () => {
          throw new Error('not available')
        }
      } as never,
      true
    )

    expect(result.level).toBe('unsupported')
    expect(result.detail).toContain('not available')
  })
})
