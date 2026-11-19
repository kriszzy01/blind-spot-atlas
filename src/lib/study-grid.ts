// The study area's 100 m grid, shared by the wildlife records and the air-quality coverage, so
// every "share of the study area" is counted on the same squares the map draws. No '@/' imports:
// build scripts load it too.

/** The side of a square of the study grid. */
export const STUDY_GRID_CELL_METERS = 100

const EARTH_CIRCUMFERENCE_METERS = 40_075_016.686
const METERS_PER_DEGREE = EARTH_CIRCUMFERENCE_METERS / 360

export type StudyArea = readonly [west: number, south: number, east: number, north: number]
type Position = [longitude: number, latitude: number]

/** Metres per degree of longitude at the study area's middle latitude. */
function metersPerLongitudeDegree([, south, , north]: StudyArea): number {
  return METERS_PER_DEGREE * Math.cos((((south + north) / 2) * Math.PI) / 180)
}

/** How many squares fit across and up the study area (the last ones may stick out a little). */
export function gridSize(studyArea: StudyArea, cellMeters: number) {
  const [west, south, east, north] = studyArea
  return {
    columnCount: Math.ceil(((east - west) * metersPerLongitudeDegree(studyArea)) / cellMeters),
    rowCount: Math.ceil(((north - south) * METERS_PER_DEGREE) / cellMeters),
  }
}

/** The square a point falls in, counted from the study area's south-west corner; null outside. */
export function cellOf(
  [longitude, latitude]: readonly [number, number],
  studyArea: StudyArea,
  cellMeters: number,
): [column: number, row: number] | null {
  const [west, south, east, north] = studyArea
  if (longitude < west || longitude > east || latitude < south || latitude > north) return null
  const { columnCount, rowCount } = gridSize(studyArea, cellMeters)
  const column = Math.floor(((longitude - west) * metersPerLongitudeDegree(studyArea)) / cellMeters)
  const row = Math.floor(((latitude - south) * METERS_PER_DEGREE) / cellMeters)
  return [Math.min(column, columnCount - 1), Math.min(row, rowCount - 1)]
}

/** A square's edges in lon/lat, [west, south, east, north], clipped to the study area. */
export function cellBounds(
  column: number,
  row: number,
  studyArea: StudyArea,
  cellMeters: number,
): [number, number, number, number] {
  const [west, south, east, north] = studyArea
  const longitudeStep = cellMeters / metersPerLongitudeDegree(studyArea)
  const latitudeStep = cellMeters / METERS_PER_DEGREE
  return [
    west + column * longitudeStep,
    south + row * latitudeStep,
    Math.min(west + (column + 1) * longitudeStep, east),
    Math.min(south + (row + 1) * latitudeStep, north),
  ]
}

/** A square's middle, [longitude, latitude]. */
export function cellCentre(
  column: number,
  row: number,
  studyArea: StudyArea,
  cellMeters: number,
): Position {
  const [west, south, east, north] = cellBounds(column, row, studyArea, cellMeters)
  return [(west + east) / 2, (south + north) / 2]
}
