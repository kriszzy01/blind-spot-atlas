/** A GeoJSON polygon's rings: the first is the outer boundary, any others are holes. */
export type PolygonRings = ReadonlyArray<ReadonlyArray<readonly [number, number]>>

type BoundingBoxTuple = readonly [west: number, south: number, east: number, north: number]

/** WGS84 equatorial circumference, as used by Web Mercator. */
export const EARTH_CIRCUMFERENCE_METERS = 40_075_016.686

const METERS_PER_DEGREE = EARTH_CIRCUMFERENCE_METERS / 360

/**
 * Approximate width and height of a small bounding box in kilometres (spherical Earth,
 * width measured at the box's middle latitude). Good to a few percent for city-sized boxes.
 */
export function boundingBoxSizeKilometers(boundingBox: BoundingBoxTuple): {
  widthKilometers: number
  heightKilometers: number
} {
  const [west, south, east, north] = boundingBox
  const middleLatitudeRadians = (((south + north) / 2) * Math.PI) / 180
  return {
    widthKilometers: ((east - west) * METERS_PER_DEGREE * Math.cos(middleLatitudeRadians)) / 1000,
    heightKilometers: ((north - south) * METERS_PER_DEGREE) / 1000,
  }
}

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

/**
 * Straight-line metres between two nearby points (equirectangular, spherical Earth): well
 * under 1% off for the few kilometres across the demo area.
 */
export function distanceMeters(
  [firstLongitude, firstLatitude]: readonly [number, number],
  [secondLongitude, secondLatitude]: readonly [number, number],
): number {
  const middleLatitudeRadians = (((firstLatitude + secondLatitude) / 2) * Math.PI) / 180
  const eastMeters =
    (secondLongitude - firstLongitude) * METERS_PER_DEGREE * Math.cos(middleLatitudeRadians)
  const northMeters = (secondLatitude - firstLatitude) * METERS_PER_DEGREE
  return Math.hypot(eastMeters, northMeters)
}

/**
 * A closed ring approximating a circle of this radius around a point (spherical Earth,
 * fine for the tens to hundreds of metres a note's "roughly how big?" covers).
 */
export function circleRing(
  [centerLongitude, centerLatitude]: readonly [number, number],
  radiusMeters: number,
  vertexCount = 48,
): Array<[number, number]> {
  const latitudeRadiusDegrees = radiusMeters / METERS_PER_DEGREE
  const longitudeRadiusDegrees = latitudeRadiusDegrees / Math.cos((centerLatitude * Math.PI) / 180)
  const ring: Array<[number, number]> = []
  for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
    const angle = (vertexIndex / vertexCount) * 2 * Math.PI
    ring.push([
      centerLongitude + longitudeRadiusDegrees * Math.cos(angle),
      centerLatitude + latitudeRadiusDegrees * Math.sin(angle),
    ])
  }
  const [firstVertex] = ring
  if (firstVertex) {
    ring.push([...firstVertex])
  }
  return ring
}
