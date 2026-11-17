import { EARTH_CIRCUMFERENCE_METERS } from '@/lib/geo'

/** Sentinel-2's finest true-colour pixel size (bands B02, B03, B04). */
export const SENTINEL2_PIXEL_METERS = 10

/** Landsat 8/9's true-colour pixel size (OLI bands 2, 3, 4). */
export const LANDSAT_PIXEL_METERS = 30

/**
 * How many CSS pixels one sensor pixel must cover before the enlargement is plainly visible.
 * Measured in CSS pixels, not device pixels, so the threshold is the same on every screen.
 * The panel note and Step 4's hard-edged pixels must both use isSensorPixelVisiblyEnlarged,
 * so the note and the visible squares appear at the same zoom.
 */
export const VISIBLE_ENLARGEMENT_CSS_PIXELS = 3

/** MapLibre's zoom levels are defined for 512-pixel tiles. */
const MAPLIBRE_TILE_SIZE_PIXELS = 512

/** Ground distance covered by one CSS pixel at this zoom and latitude (Web Mercator). */
export function metersPerCssPixel(zoom: number, latitude: number): number {
  const latitudeRadians = (latitude * Math.PI) / 180
  return (
    (EARTH_CIRCUMFERENCE_METERS * Math.cos(latitudeRadians)) /
    (MAPLIBRE_TILE_SIZE_PIXELS * 2 ** zoom)
  )
}

/**
 * True when one sensor pixel covers at least VISIBLE_ENLARGEMENT_CSS_PIXELS on screen, so
 * zooming in further visibly enlarges pixels and reveals no new detail.
 */
export function isSensorPixelVisiblyEnlarged(
  sensorPixelMeters: number,
  zoom: number,
  latitude: number,
): boolean {
  const cssPixelsPerSensorPixel = sensorPixelMeters / metersPerCssPixel(zoom, latitude)
  return cssPixelsPerSensorPixel >= VISIBLE_ENLARGEMENT_CSS_PIXELS
}
