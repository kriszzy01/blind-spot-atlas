import { describe, expect, it } from 'vitest'
import { buildGridGapFeatures } from '@/lib/grid-gaps'
import { gridSize } from '@/lib/study-grid'

/** A just-under 300 × 200 m study area: 3 columns, 2 rows of 100 m squares. */
const studyArea = [
  13.4,
  52.47,
  13.4 + 299 / (111_319.49 * Math.cos((52.4709 * Math.PI) / 180)),
  52.47 + 199 / 111_319.49,
] as const

describe('buildGridGapFeatures', () => {
  it('is a 3 × 2 grid for this test', () => {
    expect(gridSize(studyArea, 100)).toEqual({ columnCount: 3, rowCount: 2 })
  })

  it('merges a row of gap squares into one rectangle', () => {
    const { squares } = buildGridGapFeatures((_, row) => row === 0, studyArea, 100)
    expect(squares.features).toHaveLength(1)
  })

  it('outlines only where a gap meets a non-gap square, not the study area edge', () => {
    // The bottom row is a gap: its only inner edge is the line shared with the top row.
    const { edges } = buildGridGapFeatures((_, row) => row === 0, studyArea, 100)
    expect(edges.features[0]?.geometry.coordinates).toHaveLength(3)
    // A single gap square in the corner meets two neighbours.
    const corner = buildGridGapFeatures((column, row) => column === 0 && row === 0, studyArea, 100)
    expect(corner.edges.features[0]?.geometry.coordinates).toHaveLength(2)
  })

  it('draws nothing when there is no gap, and no edges when everything is one', () => {
    expect(buildGridGapFeatures(() => false, studyArea, 100).squares.features).toEqual([])
    const allGap = buildGridGapFeatures(() => true, studyArea, 100)
    expect(allGap.squares.features).toHaveLength(2)
    expect(allGap.edges.features).toEqual([])
  })
})
