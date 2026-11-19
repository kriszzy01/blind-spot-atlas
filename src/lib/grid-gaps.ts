import { cellBounds, gridSize, type StudyArea } from '@/lib/study-grid'

// App-only: it builds GeoJSON for the map, so it stays out of the study grid the build scripts load.

type Position = [longitude: number, latitude: number]

/**
 * The gap squares as map features: the squares themselves, merged into one rectangle per run
 * along a row (fewer features, same area), and the outer edge of each gap patch: only the
 * sides where a gap square meets a non-gap square, so a patch is outlined, not each square.
 * Sides on the study area's own edge are left to the study-area outline.
 */
export function buildGridGapFeatures(
  isGap: (column: number, row: number) => boolean,
  studyArea: StudyArea,
  cellMeters: number,
): {
  squares: GeoJSON.FeatureCollection<GeoJSON.Polygon>
  edges: GeoJSON.FeatureCollection<GeoJSON.MultiLineString>
} {
  const { columnCount, rowCount } = gridSize(studyArea, cellMeters)
  const isGapInside = (column: number, row: number) =>
    column >= 0 && column < columnCount && row >= 0 && row < rowCount && isGap(column, row)
  const isInside = (column: number, row: number) =>
    column >= 0 && column < columnCount && row >= 0 && row < rowCount
  const squares: GeoJSON.Feature<GeoJSON.Polygon>[] = []
  const segments: Array<[Position, Position]> = []
  for (let row = 0; row < rowCount; row++) {
    let runStart: number | null = null
    for (let column = 0; column <= columnCount; column++) {
      const gap = column < columnCount && isGapInside(column, row)
      if (gap && runStart === null) runStart = column
      if (!gap && runStart !== null) {
        const [west, south] = cellBounds(runStart, row, studyArea, cellMeters)
        const [, , east, north] = cellBounds(column - 1, row, studyArea, cellMeters)
        squares.push({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [west, south],
                [east, south],
                [east, north],
                [west, north],
                [west, south],
              ],
            ],
          },
        })
        runStart = null
      }
      if (!gap) continue
      const [west, south, east, north] = cellBounds(column, row, studyArea, cellMeters)
      // A side is an outer edge when the square beyond it is inside the grid and not a gap.
      if (isInside(column - 1, row) && !isGapInside(column - 1, row)) {
        segments.push([
          [west, south],
          [west, north],
        ])
      }
      if (isInside(column + 1, row) && !isGapInside(column + 1, row)) {
        segments.push([
          [east, south],
          [east, north],
        ])
      }
      if (isInside(column, row - 1) && !isGapInside(column, row - 1)) {
        segments.push([
          [west, south],
          [east, south],
        ])
      }
      if (isInside(column, row + 1) && !isGapInside(column, row + 1)) {
        segments.push([
          [west, north],
          [east, north],
        ])
      }
    }
  }
  return {
    squares: { type: 'FeatureCollection', features: squares },
    edges: {
      type: 'FeatureCollection',
      features:
        segments.length > 0
          ? [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'MultiLineString', coordinates: segments },
              },
            ]
          : [],
    },
  }
}
