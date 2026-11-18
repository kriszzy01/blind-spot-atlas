import { describe, expect, it } from 'vitest'
import {
  describeAreaCover,
  describeImageAge,
  formatFileDate,
  formatPlatform,
  formatTimeGap,
  splitCloudCover,
} from '@/features/layers/scene-format'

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

describe('describeImageAge', () => {
  const now = new Date('2026-11-18T12:00:00Z')

  it('counts whole days from now, and calls a same-day image today', () => {
    expect(describeImageAge('2026-11-18T10:16:18Z', now)).toEqual({
      label: 'Today',
      isStale: false,
    })
    expect(describeImageAge('2026-11-17T10:16:18Z', now).label).toBe('1 day old')
    expect(describeImageAge('2026-11-15T10:16:18Z', now).label).toBe('3 days old')
  })

  it('is stale only past 30 days, and stays in days rather than rounding to months', () => {
    expect(describeImageAge('2026-10-19T12:00:00Z', now)).toEqual({
      label: '30 days old',
      isStale: false,
    })
    expect(describeImageAge('2026-10-18T12:00:00Z', now)).toEqual({
      label: '31 days old',
      isStale: true,
    })
    expect(describeImageAge('2026-08-08T10:26:10Z', now).label).toBe('102 days old')
  })
})

describe('splitCloudCover', () => {
  const august = {
    cloudPercent: 22,
    shadowPercent: 36.5,
    lowConfidencePercent: 10.5,
    unclassifiedPercent: 0,
    noDataPercent: 0,
  }

  it("keeps Sentinel-2's headline, which already counts its possible cloud", () => {
    expect(splitCloudCover(august, 'sentinel2')).toEqual({
      totalPercent: 22,
      certainPercent: 11,
      possiblePercent: 11,
    })
  })

  it("adds Landsat's possible cloud, which its stored figure leaves out", () => {
    const landsatAugust = {
      cloudPercent: 76.2,
      shadowPercent: 22,
      lowConfidencePercent: 0.4,
      unclassifiedPercent: 0,
      noDataPercent: 0,
    }
    expect(splitCloudCover(landsatAugust, 'landsat')).toEqual({
      totalPercent: 77,
      certainPercent: 77,
      possiblePercent: 0,
    })
    expect(describeAreaCover(landsatAugust, 'landsat')).toBe('77% cloud · 22% shadow')
  })

  it('always adds up after rounding', () => {
    for (const lowConfidencePercent of [0, 0.4, 0.5, 10.5, 22]) {
      const split = splitCloudCover({ ...august, lowConfidencePercent }, 'sentinel2')
      expect(split.certainPercent + split.possiblePercent).toBe(split.totalPercent)
      expect(split.certainPercent).toBeGreaterThanOrEqual(0)
    }
  })
})
