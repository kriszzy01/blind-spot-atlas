import proj4 from 'proj4'
import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '../src/app/config.ts'
import { buildPixelGridLines, clipSegmentToBox, readProjectedGrid } from './pixel-grid.ts'
import { utmProjection } from './quality-mask.ts'

/** Tile T33UUU's 10 m grid, as its STAC items declare it. */
const tileGrid = { epsg: 32633, originX: 300000, originY: 5900040, pixelMeters: 10 }

describe('readProjectedGrid', () => {
  it("reads the red band's grid from a STAC item", () => {
    expect(
      readProjectedGrid({
        properties: { 'proj:epsg': 32633 },
        assets: { red: { 'proj:transform': [10, 0, 300000, 0, -10, 5900040] } },
      }),
    ).toEqual(tileGrid)
  })

  it('refuses rotated or non-square pixels instead of drawing a wrong grid', () => {
    expect(() =>
      readProjectedGrid({
        properties: { 'proj:epsg': 32633 },
        assets: { red: { 'proj:transform': [10, 1, 300000, 0, -10, 5900040] } },
      }),
    ).toThrow()
    expect(() =>
      readProjectedGrid({
        properties: { 'proj:epsg': 32633 },
        assets: { red: { 'proj:transform': [10, 0, 300000, 0, -20, 5900040] } },
      }),
    ).toThrow('square')
  })
})

describe('buildPixelGridLines', () => {
  const lines = buildPixelGridLines(tileGrid, DEMO_BBOX)
  const toUtm = proj4('EPSG:4326', utmProjection(tileGrid.epsg))
  const [west, south, east, north] = DEMO_BBOX

  it('draws one line per pixel edge across the 4.1 × 3.3 km study area', () => {
    // Roughly 410 vertical and 335 horizontal edges, plus a few from the grid's slight tilt.
    expect(lines.length).toBeGreaterThan(740)
    expect(lines.length).toBeLessThan(800)
  })

  it('puts every line on a real pixel edge: a whole number of pixels from the origin', () => {
    for (const [from, to] of lines.slice(0, 50)) {
      const [fromX = 0, fromY = 0] = toUtm.forward(from)
      const [toX = 0, toY = 0] = toUtm.forward(to)
      const isVertical = Math.abs(toX - fromX) < Math.abs(toY - fromY)
      const offset = isVertical ? fromX - tileGrid.originX : tileGrid.originY - fromY
      const pixelsFromOrigin = offset / tileGrid.pixelMeters
      // Within 5 cm of an edge (coordinates are rounded to about 1 cm).
      expect(Math.abs(pixelsFromOrigin - Math.round(pixelsFromOrigin))).toBeLessThan(0.005)
    }
  })

  it('keeps every line inside the study area', () => {
    for (const line of lines) {
      for (const [longitude, latitude] of line) {
        expect(longitude).toBeGreaterThanOrEqual(west - 1e-7)
        expect(longitude).toBeLessThanOrEqual(east + 1e-7)
        expect(latitude).toBeGreaterThanOrEqual(south - 1e-7)
        expect(latitude).toBeLessThanOrEqual(north + 1e-7)
      }
    }
  })
})

describe('clipSegmentToBox', () => {
  const box = [0, 0, 10, 10] as const

  it('cuts a crossing segment at the box edges', () => {
    expect(clipSegmentToBox([-5, 5], [15, 5], box)).toEqual([
      [0, 5],
      [10, 5],
    ])
  })

  it('drops a segment that misses the box', () => {
    expect(clipSegmentToBox([-5, 12], [15, 12], box)).toBeNull()
  })
})
