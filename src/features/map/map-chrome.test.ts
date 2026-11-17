import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '@/app/config'
import {
  buildCoverageOutlineFeature,
  buildPixelGridFeature,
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

describe('buildPixelGridFeature', () => {
  it('draws one line per 10 m step across the demo area', () => {
    const { geometry } = buildPixelGridFeature(DEMO_BBOX, 10)
    const [west, south, east, north] = DEMO_BBOX

    expect(geometry.type).toBe('MultiLineString')
    const verticalLines = geometry.coordinates.filter(
      (line) => must(line[0])[0] === must(line[1])[0],
    )
    const horizontalLines = geometry.coordinates.filter(
      (line) => must(line[0])[1] === must(line[1])[1],
    )
    // ~4.1 km across at 52.5°N → about 410 vertical lines; ~3.3 km → about 330 horizontal.
    expect(verticalLines.length).toBeGreaterThan(400)
    expect(verticalLines.length).toBeLessThan(415)
    expect(horizontalLines.length).toBeGreaterThan(325)
    expect(horizontalLines.length).toBeLessThan(340)

    // Snapping can place the outermost lines up to one step (≈1.5e-4°) outside the bbox.
    const slack = 2e-4
    for (const line of geometry.coordinates) {
      for (const position of line) {
        const [longitude, latitude] = position
        expect(longitude).toBeGreaterThanOrEqual(west - slack)
        expect(longitude).toBeLessThanOrEqual(east + slack)
        expect(latitude).toBeGreaterThanOrEqual(south - slack)
        expect(latitude).toBeLessThanOrEqual(north + slack)
      }
    }
  })

  it('snaps lines to a stable global grid', () => {
    const { geometry } = buildPixelGridFeature(DEMO_BBOX, 10)
    const verticalLines = geometry.coordinates.filter(
      (line) => must(line[0])[0] === must(line[1])[0],
    )
    const longitudes = verticalLines.map((line) => must(line[0])[0])
    const stepDegrees = must(longitudes[1]) - must(longitudes[0])
    for (let index = 1; index < longitudes.length; index += 1) {
      expect(must(longitudes[index]) - must(longitudes[index - 1])).toBeCloseTo(stepDegrees, 7)
    }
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
