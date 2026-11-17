import { describe, expect, it } from 'vitest'
import { oklchToHex } from '@/lib/oklch'

describe('oklchToHex', () => {
  it('converts achromatic endpoints', () => {
    expect(oklchToHex('oklch(1 0 0)')).toBe('#ffffff')
    expect(oklchToHex('oklch(0 0 0)')).toBe('#000000')
  })

  it('keeps greys neutral and ordered by lightness', () => {
    const midHex = oklchToHex('oklch(0.5 0 0)')
    expect(midHex).toMatch(/^#[0-9a-f]{6}$/)
    const mid = Number.parseInt(midHex?.slice(1, 3) ?? '0', 16)
    const darker = Number.parseInt(oklchToHex('oklch(0.25 0 0)')?.slice(1, 3) ?? '0', 16)
    const lighter = Number.parseInt(oklchToHex('oklch(0.75 0 0)')?.slice(1, 3) ?? '0', 16)
    expect(darker).toBeLessThan(mid)
    expect(mid).toBeLessThan(lighter)
  })

  it('appends an alpha byte when the colour has one', () => {
    expect(oklchToHex('oklch(0.2 0 0 / 0.35)')).toMatch(/^#[0-9a-f]{8}$/)
    expect(oklchToHex('oklch(0.2 0 0 / 35%)')).toMatch(/^#[0-9a-f]{8}$/)
    expect(oklchToHex('oklch(0.2 0 0 / 1)')).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('parses percent lightness', () => {
    expect(oklchToHex('oklch(100% 0 0)')).toBe('#ffffff')
  })

  it('returns null for strings that are not oklch colours', () => {
    expect(oklchToHex('#333333')).toBeNull()
    expect(oklchToHex('not-a-color')).toBeNull()
    expect(oklchToHex('oklch(abc 0 0)')).toBeNull()
  })
})
