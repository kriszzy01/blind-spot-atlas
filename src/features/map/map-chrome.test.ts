import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '@/app/config'
import {
  buildBlindSpotsFeatures,
  buildCoverageOutlineFeature,
  parseDashArray,
} from '@/features/map/map-chrome'

function must<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('expected a value')
  }
  return value
}

describe('buildCoverageOutlineFeature', () => {
  it('returns a closed ring around the bbox', () => {
    const feature = buildCoverageOutlineFeature(DEMO_BBOX)
    const ring = must(feature.geometry.coordinates[0])

    expect(feature.type).toBe('Feature')
    expect(feature.geometry.type).toBe('Polygon')
    expect(ring).toEqual([
      [DEMO_BBOX[0], DEMO_BBOX[1]],
      [DEMO_BBOX[2], DEMO_BBOX[1]],
      [DEMO_BBOX[2], DEMO_BBOX[3]],
      [DEMO_BBOX[0], DEMO_BBOX[3]],
      [DEMO_BBOX[0], DEMO_BBOX[1]],
    ])
  })
})

describe('buildBlindSpotsFeatures', () => {
  it('veils past the study area and hatches only outside it', () => {
    const [veil, outOfRange] = buildBlindSpotsFeatures(DEMO_BBOX, 1).features
    const [west, south, east, north] = DEMO_BBOX
    const outerRing = must(veil?.geometry.coordinates[0])

    expect(veil?.properties.role).toBe('veil')
    expect(veil?.geometry.coordinates).toHaveLength(1)
    expect(outerRing[0]).toEqual([west - 1, south - 1])
    expect(outerRing[2]).toEqual([east + 1, north + 1])

    expect(outOfRange?.properties.role).toBe('out-of-range')
    const [outOfRangeOuter, studyAreaHole] = must(outOfRange).geometry.coordinates
    expect(outOfRangeOuter).toEqual(outerRing)
    // The hole is the study area, wound clockwise (the outer ring runs anticlockwise).
    expect(studyAreaHole).toEqual([
      [west, south],
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ])
  })
})

describe('parseDashArray', () => {
  it('parses px token pairs', () => {
    expect(parseDashArray('6px 4px')).toEqual([6, 4])
  })

  it('returns null for tokens without two numbers', () => {
    expect(parseDashArray('')).toBeNull()
    expect(parseDashArray('solid')).toBeNull()
  })
})
