import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchPlanetaryComputerToken,
  msUntilRefresh,
  signBlobUrl,
  TOKEN_REFRESH_MARGIN_MS,
} from '@/features/layers/planetary-computer-token'

const token = { value: 'st=a&se=b&sig=c', expiresAt: Date.parse('2026-11-17T05:11:00Z') }

describe('signBlobUrl', () => {
  it('appends the token as the query string, or after an existing one', () => {
    expect(signBlobUrl('https://blob.example/SR_B4.TIF', token)).toBe(
      'https://blob.example/SR_B4.TIF?st=a&se=b&sig=c',
    )
    expect(signBlobUrl('https://blob.example/SR_B4.TIF?x=1', token)).toBe(
      'https://blob.example/SR_B4.TIF?x=1&st=a&se=b&sig=c',
    )
  })
})

describe('msUntilRefresh', () => {
  it('refreshes five minutes before expiry', () => {
    const now = token.expiresAt - 45 * 60 * 1000
    expect(msUntilRefresh(token, now)).toBe(45 * 60 * 1000 - TOKEN_REFRESH_MARGIN_MS)
  })

  it('never schedules sooner than 30 s, even for an almost-expired token', () => {
    expect(msUntilRefresh(token, token.expiresAt - 1000)).toBe(30 * 1000)
  })
})

describe('fetchPlanetaryComputerToken', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('validates the response and reads the expiry', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ token: 'st=a&se=b&sig=c', 'msft:expiry': '2026-11-17T05:11:00Z' }),
      ),
    )

    await expect(fetchPlanetaryComputerToken('https://pc.example/token')).resolves.toEqual(token)
  })

  it('rejects a malformed response instead of signing URLs with garbage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ token: '' })),
    )

    await expect(fetchPlanetaryComputerToken('https://pc.example/token')).rejects.toThrow()
  })
})
