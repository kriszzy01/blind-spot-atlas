/** A GeoJSON polygon's rings: the first is the outer boundary, any others are holes. */
export type PolygonRings = ReadonlyArray<ReadonlyArray<readonly [number, number]>>

type BoundingBoxTuple = readonly [west: number, south: number, east: number, north: number]

/** Ray-casting test: is the point inside the ring? Points exactly on an edge may go either way. */
function isPointInRing(
  longitude: number,
  latitude: number,
  ring: ReadonlyArray<readonly [number, number]>,
): boolean {
  let isInside = false
  for (
    let index = 0, previousIndex = ring.length - 1;
    index < ring.length;
    previousIndex = index++
  ) {
    const current = ring[index]
    const previous = ring[previousIndex]
    if (!current || !previous) {
      continue
    }
    const [currentLongitude, currentLatitude] = current
    const [previousLongitude, previousLatitude] = previous
    const crossesRay =
      currentLatitude > latitude !== previousLatitude > latitude &&
      longitude <
        ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
          (previousLatitude - currentLatitude) +
          currentLongitude
    if (crossesRay) {
      isInside = !isInside
    }
  }
  return isInside
}

/** Is the point inside the polygon's outer ring and outside all of its holes? */
export function isPointInPolygon(
  longitude: number,
  latitude: number,
  rings: PolygonRings,
): boolean {
  const [outerRing, ...holes] = rings
  if (!outerRing || !isPointInRing(longitude, latitude, outerRing)) {
    return false
  }
  return holes.every((hole) => !isPointInRing(longitude, latitude, hole))
}

/**
 * Does the polygon contain all four corners of the bounding box?
 * Good enough for a small box inside a large footprint with straight edges, such as a
 * 4 km demo area inside a 110 km satellite tile footprint. Not a general containment test.
 */
export function polygonContainsBoundingBox(
  rings: PolygonRings,
  boundingBox: BoundingBoxTuple,
): boolean {
  const [west, south, east, north] = boundingBox
  const corners: Array<readonly [number, number]> = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ]
  return corners.every(([longitude, latitude]) => isPointInPolygon(longitude, latitude, rings))
}
