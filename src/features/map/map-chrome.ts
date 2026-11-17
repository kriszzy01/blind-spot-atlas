import type { Map as MaplibreMap } from 'maplibre-gl'
import { type BoundingBox, DEMO_BBOX } from '@/app/config'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { findFirstLabelLayerId } from '@/features/map/deck-overlay'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { EARTH_CIRCUMFERENCE_METERS } from '@/lib/geo'
import { oklchToHex } from '@/lib/oklch'

/**
 * Map chrome: the always-on "honesty" overlays drawn with MapLibre (not deck.gl), so they
 * sit above the imagery but below the basemap labels. Two pieces:
 * - the CoverageEdge outline of the demo area (the area this atlas studies; imagery continues
 *   beyond it, so it marks the study area, not where the data stops), and
 * - the ResolutionGhost grid: one line per Sentinel-2 pixel, shown past finest detail.
 * Colours come from the uncertainty-grammar tokens and re-apply on colour-scheme change.
 */

export const COVERAGE_SOURCE_ID = 'atlas-coverage-outline'
export const COVERAGE_LAYER_ID = 'atlas-coverage-outline-line'
export const GRID_SOURCE_ID = 'atlas-pixel-grid'
export const GRID_LAYER_ID = 'atlas-pixel-grid-lines'

/** Fallbacks when a grammar token cannot be parsed; neutral, never raw brand colour. */
const FALLBACK_COVERAGE_COLOR = '#404040'
const FALLBACK_GRID_COLOR = '#00000059'
const FALLBACK_COVERAGE_WIDTH = 2
const FALLBACK_COVERAGE_DASH: [number, number] = [6, 4]

type Position = [longitude: number, latitude: number]

export interface MapChromeHandle {
  setGridVisible(isVisible: boolean): void
  /** Stops listening for colour-scheme changes. The map's own teardown removes the layers. */
  detach(): void
}

/** The demo area as a closed ring, for the CoverageEdge outline. */
export function buildCoverageOutlineFeature(bbox: BoundingBox) {
  const [west, south, east, north] = bbox
  const ring: Position[] = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ]
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [ring] },
  }
}

/**
 * One line per sensor pixel across the demo area, snapped to a global round-metre Web
 * Mercator grid. This communicates pixel size, not the exact Sentinel-2 tile alignment —
 * Step 4's hard-edged pixels will read the true per-scene transform and replace this.
 */
export function buildPixelGridFeature(bbox: BoundingBox, stepMeters: number) {
  const [west, south, east, north] = bbox
  const midLatitudeRadians = (((south + north) / 2) * Math.PI) / 180
  const stepLongitudeDegrees =
    (stepMeters * 360) / (EARTH_CIRCUMFERENCE_METERS * Math.cos(midLatitudeRadians))
  const stepLatitudeDegrees = (stepMeters * 360) / EARTH_CIRCUMFERENCE_METERS

  const longitudes = lineValues(west, east, stepLongitudeDegrees)
  const latitudes = lineValues(south, north, stepLatitudeDegrees)
  const verticalLines: Position[][] = longitudes.map((longitude) => [
    [longitude, south],
    [longitude, north],
  ])
  const horizontalLines: Position[][] = latitudes.map((latitude) => [
    [west, latitude],
    [east, latitude],
  ])

  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'MultiLineString' as const,
      coordinates: [...verticalLines, ...horizontalLines],
    },
  }
}

/** Grid lines at every multiple of step from zero, covering [min, max]. */
function lineValues(min: number, max: number, step: number): number[] {
  const values: number[] = []
  for (let value = Math.floor(min / step) * step; value <= max; value += step) {
    // 9 decimals (~0.1 mm) keeps the GeoJSON tidy without disturbing the spacing.
    values.push(Number(value.toFixed(9)))
  }
  return values
}

/** '6px 4px' → [6, 4]; null when the token holds no numbers. */
export function parseDashArray(token: string): [number, number] | null {
  const numbers = token.match(/[\d.]+/g)?.map(Number)
  if (!numbers || numbers.length < 2 || numbers[0] === undefined || numbers[1] === undefined) {
    return null
  }
  return [numbers[0], numbers[1]]
}

function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function applyChromeColors(map: MaplibreMap): void {
  const coverageColor =
    oklchToHex(readToken('--grammar-coverage-edge-color')) ?? FALLBACK_COVERAGE_COLOR
  const coverageWidth = Number.parseFloat(readToken('--grammar-coverage-edge-stroke'))
  const coverageDash = parseDashArray(readToken('--grammar-coverage-edge-dash'))
  const gridColor = oklchToHex(readToken('--grammar-resolution-ghost-color')) ?? FALLBACK_GRID_COLOR

  map.setPaintProperty(COVERAGE_LAYER_ID, 'line-color', coverageColor)
  map.setPaintProperty(
    COVERAGE_LAYER_ID,
    'line-width',
    Number.isFinite(coverageWidth) ? coverageWidth : FALLBACK_COVERAGE_WIDTH,
  )
  map.setPaintProperty(COVERAGE_LAYER_ID, 'line-dasharray', coverageDash ?? FALLBACK_COVERAGE_DASH)
  map.setPaintProperty(GRID_LAYER_ID, 'line-color', gridColor)
  map.setPaintProperty(GRID_LAYER_ID, 'line-width', 1)
}

/**
 * Adds the coverage outline and the (initially hidden) pixel grid to the loaded map,
 * beneath the basemap labels, and keeps their colours in sync with the theme.
 */
export function addMapChrome(map: MaplibreMap): MapChromeHandle {
  const beforeId = findFirstLabelLayerId(map)
  map.addSource(COVERAGE_SOURCE_ID, {
    type: 'geojson',
    data: buildCoverageOutlineFeature(DEMO_BBOX),
  })
  map.addSource(GRID_SOURCE_ID, {
    type: 'geojson',
    data: buildPixelGridFeature(DEMO_BBOX, SENTINEL2_PIXEL_METERS),
  })
  map.addLayer(
    {
      id: COVERAGE_LAYER_ID,
      type: 'line',
      source: COVERAGE_SOURCE_ID,
      paint: {
        'line-color': FALLBACK_COVERAGE_COLOR,
        'line-width': FALLBACK_COVERAGE_WIDTH,
        'line-dasharray': FALLBACK_COVERAGE_DASH,
      },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: GRID_LAYER_ID,
      type: 'line',
      source: GRID_SOURCE_ID,
      layout: { visibility: 'none' },
      paint: { 'line-color': FALLBACK_GRID_COLOR, 'line-width': 1 },
    },
    beforeId,
  )
  applyChromeColors(map)

  const handleColorSchemeChange = () => applyChromeColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  return {
    setGridVisible: (isVisible) => {
      map.setLayoutProperty(GRID_LAYER_ID, 'visibility', isVisible ? 'visible' : 'none')
    },
    detach: () => window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange),
  }
}
