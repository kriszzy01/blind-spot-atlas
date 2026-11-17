import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '@/app/config'
import {
  boundingBoxSizeKilometers,
  circleRing,
  isPointInPolygon,
  type PolygonRings,
  polygonContainsBoundingBox,
} from '@/lib/geo'

describe('boundingBoxSizeKilometers', () => {
  it('measures the demo area as about 4.1 × 3.3 km', () => {
    const { widthKilometers, heightKilometers } = boundingBoxSizeKilometers(DEMO_BBOX)

    expect(widthKilometers).toBeCloseTo(4.07, 1)
    expect(heightKilometers).toBeCloseTo(3.34, 1)
  })
})

const unitSquare: PolygonRings = [
  [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ],
]

const squareWithHole: PolygonRings = [
  ...unitSquare,
  [
    [4, 4],
    [6, 4],
    [6, 6],
    [4, 6],
    [4, 4],
  ],
]

describe('isPointInPolygon', () => {
  it('finds points inside and outside the outer ring', () => {
    expect(isPointInPolygon(5, 5, unitSquare)).toBe(true)
    expect(isPointInPolygon(15, 5, unitSquare)).toBe(false)
  })

  it('treats points inside a hole as outside', () => {
    expect(isPointInPolygon(5, 5, squareWithHole)).toBe(false)
    expect(isPointInPolygon(2, 2, squareWithHole)).toBe(true)
  })
})

describe('polygonContainsBoundingBox', () => {
  it('is true only when every corner is inside', () => {
    expect(polygonContainsBoundingBox(unitSquare, [1, 1, 3, 3])).toBe(true)
    expect(polygonContainsBoundingBox(unitSquare, [8, 8, 12, 12])).toBe(false)
  })

  it('rejects a box that straddles a footprint edge', () => {
    const footprintEndingAtLongitude12 = [
      [
        [0, 0],
        [12, 0],
        [12, 10],
        [0, 10],
        [0, 0],
      ],
    ] as const satisfies PolygonRings
    expect(polygonContainsBoundingBox(footprintEndingAtLongitude12, [11, 2, 13, 4])).toBe(false)
  })
})

describe('circleRing', () => {
  it('returns a closed ring about the given radius from the centre', () => {
    const center = [13.4, 52.47] as const
    const ring = circleRing(center, 100)

    expect(ring.at(0)).toEqual(ring.at(-1))
    for (const [longitude, latitude] of ring) {
      const { widthKilometers, heightKilometers } = boundingBoxSizeKilometers([
        Math.min(center[0], longitude),
        Math.min(center[1], latitude),
        Math.max(center[0], longitude),
        Math.max(center[1], latitude),
      ])
      expect(Math.hypot(widthKilometers, heightKilometers) * 1000).toBeCloseTo(100, 0)
    }
  })
})
