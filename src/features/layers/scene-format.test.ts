import { describe, expect, it } from 'vitest'
import { formatFileDate, formatPlatform, formatTimeGap } from '@/features/layers/scene-format'

describe('formatTimeGap', () => {
  it('uses minutes, hours or days, with the direction', () => {
    expect(formatTimeGap(-14 / (24 * 60))).toBe('14 min earlier')
    expect(formatTimeGap(5 / 24)).toBe('5 h later')
    expect(formatTimeGap(-1.02)).toBe('1 day earlier')
    expect(formatTimeGap(-12.01)).toBe('12 days earlier')
    expect(formatTimeGap(2.99)).toBe('3 days later')
  })
})

describe('formatPlatform', () => {
  it('names both missions the way their operators do', () => {
    expect(formatPlatform('sentinel-2b')).toBe('Sentinel-2B')
    expect(formatPlatform('landsat-9')).toBe('Landsat 9')
  })
})

describe('formatFileDate', () => {
  it('formats as year-month-day in UTC, for file names', () => {
    expect(formatFileDate(new Date('2026-11-18T23:30:00Z'))).toBe('2026-11-18')
    expect(formatFileDate(new Date('2026-01-05T00:00:00Z'))).toBe('2026-01-05')
  })
})
