import { describe, expect, it } from 'vitest'
import {
  findClearestPair,
  findNearestPartner,
  gapInDays,
  keepOnePerPass,
  type PairCandidate,
} from './pair-scenes.ts'

function candidate(sceneId: string, acquiredAt: string, cloudPercent: number): PairCandidate {
  return { sceneId, acquiredAt, cloudPercent }
}

describe('gapInDays', () => {
  it('is negative when the second time is earlier', () => {
    expect(gapInDays('2026-05-02T10:16:00Z', '2026-05-03T10:16:00Z')).toBe(1)
    expect(gapInDays('2026-05-02T10:16:00Z', '2026-05-01T10:16:00Z')).toBe(-1)
  })
})

describe('keepOnePerPass', () => {
  it('keeps the clearest copy of a pass listed twice, newest first', () => {
    const kept = keepOnePerPass([
      candidate('row-23', '2026-08-30T10:02:00Z', 66),
      candidate('row-24', '2026-08-30T10:02:24Z', 79),
      candidate('older', '2026-08-14T10:02:00Z', 5),
    ])

    expect(kept.map((scene) => scene.sceneId)).toEqual(['row-23', 'older'])
  })
})

describe('findClearestPair', () => {
  const sentinel2 = [
    candidate('s2-may', '2026-05-02T10:16:00Z', 0),
    candidate('s2-aug', '2026-08-27T10:16:00Z', 0),
  ]
  const landsat = [
    candidate('ls-may', '2026-05-02T10:02:00Z', 0),
    candidate('ls-aug', '2026-08-30T10:02:00Z', 66),
  ]

  it('picks the pair whose cloudier image is clearest, within the gap', () => {
    const pair = findClearestPair(sentinel2, landsat, 1)

    expect(pair?.sentinel2.sceneId).toBe('s2-may')
    expect(pair?.landsat.sceneId).toBe('ls-may')
    expect(pair?.gapDays).toBeCloseTo(-14 / (24 * 60), 6)
  })

  it('returns null when nothing is close enough in time', () => {
    expect(findClearestPair([candidate('s2', '2026-01-01T10:00:00Z', 0)], landsat, 1)).toBeNull()
  })
})

describe('findNearestPartner', () => {
  it('picks the closest Landsat scene, however cloudy, and reports the signed gap', () => {
    const partner = findNearestPartner(
      candidate('s2-nov', '2026-11-15T10:16:00Z', 18),
      [
        candidate('ls-nov-03', '2026-11-03T09:56:00Z', 94),
        candidate('ls-oct-26', '2026-10-26T09:56:00Z', 24),
      ],
      30,
    )

    expect(partner?.landsat.sceneId).toBe('ls-nov-03')
    expect(partner?.gapDays).toBeCloseTo(-12.01, 2)
  })

  it('returns null beyond the maximum gap', () => {
    expect(
      findNearestPartner(
        candidate('s2', '2026-11-15T10:16:00Z', 0),
        [candidate('ls', '2026-09-01T10:00:00Z', 0)],
        30,
      ),
    ).toBeNull()
  })
})
