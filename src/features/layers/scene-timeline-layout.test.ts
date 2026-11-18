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
      'Sept', // en-GB's short form, as in the scene dates
    ])
  })
})

describe('layoutTimelineLabels', () => {
  const realFractions = [0.344, 0.722, 0.994]

  it('keeps well-spaced labels on one row and aligns the last one inward', () => {
    // A wide track (tablet or desktop sheet): every label fits on the first row.
    expect(layoutTimelineLabels(realFractions, 500, 64)).toEqual([
      { align: 'center', row: 0 },
      { align: 'center', row: 0 },
      { align: 'end', row: 0 },
    ])
  })

  it('drops a label to the second row when it would touch the one before', () => {
    // Wider "76% cloud · Landsat" labels: 15 Nov would hit 08 Aug.
    expect(layoutTimelineLabels(realFractions, 330, 112)).toEqual([
      { align: 'center', row: 0 },
      { align: 'center', row: 0 },
      { align: 'end', row: 1 },
    ])
  })

  it('never drops a label onto one already on the second row', () => {
    // A narrow tablet panel with Landsat labels: 08 Aug drops, so 15 Nov must not follow it.
    expect(layoutTimelineLabels(realFractions, 272, 118)).toEqual([
      { align: 'center', row: 0 },
      { align: 'center', row: 1 },
      { align: 'end', row: 0 },
    ])
  })

  it('stays on one row, edges aligned inward, before the width is measured', () => {
    expect(layoutTimelineLabels([0.05, 0.5, 0.95], null, 64)).toEqual([
      { align: 'start', row: 0 },
      { align: 'center', row: 0 },
      { align: 'end', row: 0 },
    ])
  })
})
