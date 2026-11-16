import { z } from 'zod'
import { type BoundingBox, DEMO_BBOX } from '@/app/config'

/** How far past the demo area people can pan, as a fraction of its width and height. */
const PAN_MARGIN_FRACTION = 0.5

export const MAP_MIN_ZOOM = 11
export const MAP_MAX_ZOOM = 18

/** Grows a bounding box by a fraction of its size on every side. */
export function expandBoundingBox(boundingBox: BoundingBox, marginFraction: number): BoundingBox {
  const [west, south, east, north] = boundingBox
  const longitudeMargin = (east - west) * marginFraction
  const latitudeMargin = (north - south) * marginFraction
  return [
    west - longitudeMargin,
    south - latitudeMargin,
    east + longitudeMargin,
    north + latitudeMargin,
  ]
}

/** The area the map can be panned within: the demo area plus a margin. */
export const MAP_MAX_BOUNDS = expandBoundingBox(DEMO_BBOX, PAN_MARGIN_FRACTION)

const [maxBoundsWest, maxBoundsSouth, maxBoundsEast, maxBoundsNorth] = MAP_MAX_BOUNDS

/** Map view URL search params. Missing, malformed or out-of-area values become undefined. */
export const mapSearchSchema = z.object({
  lng: z.number().min(maxBoundsWest).max(maxBoundsEast).optional().catch(undefined),
  lat: z.number().min(maxBoundsSouth).max(maxBoundsNorth).optional().catch(undefined),
  zoom: z.number().min(MAP_MIN_ZOOM).max(MAP_MAX_ZOOM).optional().catch(undefined),
})

export type MapSearch = z.infer<typeof mapSearchSchema>

/** A camera position: centre and zoom. */
export type MapCamera = Required<MapSearch>

/** Returns the camera from the URL, or undefined unless all three values are present. */
export function cameraFromSearch(mapSearch: MapSearch): MapCamera | undefined {
  const { lng, lat, zoom } = mapSearch
  if (lng === undefined || lat === undefined || zoom === undefined) {
    return undefined
  }
  return { lng, lat, zoom }
}

const COORDINATE_DECIMALS = 5 // about 1 m at Berlin's latitude
const ZOOM_DECIMALS = 2

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Rounds a camera so the URL stays short and readable. */
export function roundCameraForUrl(camera: MapCamera): MapCamera {
  return {
    lng: roundTo(camera.lng, COORDINATE_DECIMALS),
    lat: roundTo(camera.lat, COORDINATE_DECIMALS),
    zoom: roundTo(camera.zoom, ZOOM_DECIMALS),
  }
}
