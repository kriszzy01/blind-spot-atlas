import { describe, expect, it } from 'vitest'
import {
  layoutTimelineLabels,
  timelineFraction,
  timelineMonthTicks,
} from '@/features/layers/scene-timeline-layout'

const searchPeriod = { start: '2025-11-17T16:27:38.027Z', end: '2026-11-17T16:27:38.027Z' }

describe('timelineFraction', () => {
  it('places a date by its real distance along the period, not by its rank', () => {
    expect(timelineFraction('2026-03-23T10:16:09Z', searchPeriod)).toBeCloseTo(0.344, 2)
    expect(timelineFraction('2026-08-08T10:26:10Z', searchPeriod)).toBeCloseTo(0.722, 2)
    expect(timelineFraction('2026-11-15T10:16:18Z', searchPeriod)).toBeCloseTo(0.994, 2)
  })

  it('clamps dates outside the period to its ends', () => {
    expect(timelineFraction('2025-01-01T00:00:00Z', searchPeriod)).toBe(0)
    expect(timelineFraction('2027-01-01T00:00:00Z', searchPeriod)).toBe(1)
  })
})

describe('timelineMonthTicks', () => {
  it('ticks the first of each month and names every third', () => {
    const ticks = timelineMonthTicks(searchPeriod)

    expect(ticks).toHaveLength(12)
    expect(ticks.filter((tick) => tick.label).map((tick) => tick.label)).toEqual([
      'Dec',
      'Mar',
      'Jun',
      'Sep', // en-GB writes "Sept"; shortened to match the other months
    ])
  })
})

describe('layoutTimelineLabels', () => {
  const realFractions = [0.344, 0.722, 0.994]

  it('leaves well-spaced labels where they are, aligning the last one inward', () => {
    expect(layoutTimelineLabels(realFractions, 500, 64)).toEqual([
      { align: 'center', shiftPx: 0 },
      { align: 'center', shiftPx: 0 },
      { align: 'end', shiftPx: 0 },
    ])
  })

  it('slides close labels apart on one row instead of dropping one below', () => {
    // The desktop panel's track: 15 Nov would touch 08 Aug, so 08 Aug moves left a little.
    expect(layoutTimelineLabels(realFractions, 312, 64)).toEqual([
      { align: 'center', shiftPx: 0 },
      { align: 'center', shiftPx: -15 },
      { align: 'end', shiftPx: 2 },
    ])
  })

  it('keeps labels apart and inside the track at phone and tablet widths', () => {
    for (const trackWidth of [248, 272, 312]) {
      const lefts = layoutTimelineLabels(realFractions, trackWidth, 64).map(
        ({ align, shiftPx }, index) => {
          const dotX = (realFractions[index] ?? 0) * trackWidth
          const preferredLeft = align === 'start' ? dotX : align === 'end' ? dotX - 64 : dotX - 32
          return preferredLeft + shiftPx
        },
      )
      lefts.forEach((left, index) => {
        expect(left).toBeGreaterThanOrEqual(-1)
        expect(left + 64).toBeLessThanOrEqual(trackWidth + 1)
        const next = lefts[index + 1]
        if (next !== undefined) expect(next - (left + 64)).toBeGreaterThanOrEqual(5)
      })
    }
  })

  it('keeps alignment, unshifted, before the width is measured', () => {
    expect(layoutTimelineLabels([0.05, 0.5, 0.95], null, 64)).toEqual([
      { align: 'start', shiftPx: 0 },
      { align: 'center', shiftPx: 0 },
      { align: 'end', shiftPx: 0 },
    ])
  })
})
