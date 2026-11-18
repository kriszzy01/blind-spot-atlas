import type { Map as MaplibreMap } from 'maplibre-gl'
import { type BoundingBox, DEMO_BBOX } from '@/app/config'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { findFirstLabelLayerId } from '@/features/map/deck-overlay'
import {
  type CloudMask,
  NO_DATA_GRAMMAR_CATEGORIES,
} from '@/features/uncertainty/cloud-mask-schema'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { EARTH_CIRCUMFERENCE_METERS } from '@/lib/geo'
import { oklchToHex } from '@/lib/oklch'

/**
 * Map chrome: the always-on "honesty" overlays drawn with MapLibre (not deck.gl), so they
 * sit above the imagery but below the basemap labels. Three pieces:
 * - the cloud mask: where the scene's own quality band says the ground isn't visible, as the
 *   NoData hatch (cloud, cirrus, shadow, no data) or the LowConfidence stipple (possibly
 *   cloud), and
 * - the CoverageEdge outline of the demo area (the area this atlas studies; imagery continues
 *   beyond it, so it marks the study area, not where the data stops), and
 * - the ResolutionGhost grid: one line per Sentinel-2 pixel, shown past finest detail, and
 * - the Blind spots view: a veil that dims the imagery so the gaps lead, and a plain muted
 *   veil over everything outside the study area ("out of range"), edged by the outline. It is
 *   not a gap pattern: the map keeps exactly two (hatch = not observed, dots = possibly cloud),
 *   so "outside the study area" never reads as "missing data".
 * Colours come from the uncertainty-grammar tokens and re-apply on colour-scheme change.
 */

export const COVERAGE_SOURCE_ID = 'atlas-coverage-outline'
export const COVERAGE_LAYER_ID = 'atlas-coverage-outline-line'
/** A solid light line under the dashes, filling their gaps, so the outline reads on any ground. */
export const COVERAGE_HALO_LAYER_ID = 'atlas-coverage-outline-halo'
export const GRID_SOURCE_ID = 'atlas-pixel-grid'
export const GRID_LAYER_ID = 'atlas-pixel-grid-lines'
export const CLOUD_MASK_SOURCE_ID = 'atlas-cloud-mask'
export const CLOUD_MASK_HATCH_LAYER_ID = 'atlas-cloud-mask-hatch'
export const CLOUD_MASK_STIPPLE_LAYER_ID = 'atlas-cloud-mask-stipple'
export const BLIND_SPOTS_SOURCE_ID = 'atlas-blind-spots'
export const BLIND_SPOTS_VEIL_LAYER_ID = 'atlas-blind-spots-veil'
export const OUT_OF_RANGE_LAYER_ID = 'atlas-blind-spots-out-of-range'
const HATCH_IMAGE_ID = 'atlas-grammar-nodata-hatch'
const STIPPLE_IMAGE_ID = 'atlas-grammar-lowconfidence-stipple'

/**
 * The lowest chrome layer. deck.gl imagery is inserted before it, so every chrome layer
 * (veil, mask, outline, grid) draws above the imagery and below the basemap labels.
 */
export const CHROME_ANCHOR_LAYER_ID = BLIND_SPOTS_VEIL_LAYER_ID

/** How far beyond the study area the out-of-range hatch reaches: past the map's pan limit. */
const OUT_OF_RANGE_MARGIN_DEGREES = 1

/** Patterns are drawn at 2× so they stay crisp on high-density screens. */
const PATTERN_PIXEL_RATIO = 2
const FALLBACK_HATCH_COLOR = '#595959'
const FALLBACK_HATCH_BACKGROUND = '#f7f7f7'
const FALLBACK_STIPPLE_COLOR = '#262626'
const FALLBACK_STIPPLE_RING = '#f7f7f7'

/** Fallbacks when a grammar token cannot be parsed; neutral, never raw brand colour. */
const FALLBACK_COVERAGE_COLOR = '#404040'
const FALLBACK_COVERAGE_HALO = '#f7f7f7'
const FALLBACK_COVERAGE_HALO_WIDTH = 0
const FALLBACK_GRID_COLOR = '#00000059'
const FALLBACK_BLIND_SPOTS_VEIL = '#f7f7f78c'
const FALLBACK_OUT_OF_RANGE_VEIL = '#e5e5e5b3'
const FALLBACK_COVERAGE_WIDTH = 2
const FALLBACK_COVERAGE_DASH: [number, number] = [6, 4]

type Position = [longitude: number, latitude: number]

export interface MapChromeHandle {
  setGridVisible(isVisible: boolean): void
  /** Shows the mask for the scene on screen; null clears it (imagery hidden or no mask). */
  setCloudMask(cloudMask: CloudMask | null): void
  /** Shows the Blind spots view: imagery dimmed, everything outside the study area hatched. */
  setBlindSpotsView(isOn: boolean): void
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
 * The Blind spots view's two shapes: the veil (a rectangle reaching `margin` degrees past the
 * study area) and "out of range" (the same rectangle with the study area cut out as a hole).
 */
export function buildBlindSpotsFeatures(bbox: BoundingBox, marginDegrees: number) {
  const [west, south, east, north] = bbox
  const outerRing: Position[] = [
    [west - marginDegrees, south - marginDegrees],
    [east + marginDegrees, south - marginDegrees],
    [east + marginDegrees, north + marginDegrees],
    [west - marginDegrees, north + marginDegrees],
    [west - marginDegrees, south - marginDegrees],
  ]
  // A hole winds the other way round from its outer ring (RFC 7946): clockwise.
  const studyAreaHole: Position[] = [
    [west, south],
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ]
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { role: 'veil' },
        geometry: { type: 'Polygon' as const, coordinates: [outerRing] },
      },
      {
        type: 'Feature' as const,
        properties: { role: 'out-of-range' },
        geometry: { type: 'Polygon' as const, coordinates: [outerRing, studyAreaHole] },
      },
    ],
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

export function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** Reads a pixel-length token such as "6px"; falls back when it holds no number. */
function readPixelToken(name: string, fallback: number): number {
  const value = Number.parseFloat(readToken(name))
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/**
 * The NoData hatch as an image: thin two-tone diagonal stripes (dark, then light) on a
 * transparent tile that joins seamlessly. Matches the grammar-nodata-hatch CSS utility used
 * for the legend swatch, and re-themes from the --grammar-nodata-* tokens.
 */
function drawHatchPattern(): ImageData | null {
  const spacing = readPixelToken('--grammar-nodata-hatch-spacing', 7) * PATTERN_PIXEL_RATIO
  const stroke = readPixelToken('--grammar-nodata-hatch-stroke', 0.75) * PATTERN_PIXEL_RATIO
  // A 45° stripe repeats every `spacing` across the stripes, i.e. every spacing·√2 along x.
  const size = Math.round(spacing * Math.SQRT2)
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  context.lineWidth = stroke
  const darkStripe = oklchToHex(readToken('--grammar-nodata-hatch-color')) ?? FALLBACK_HATCH_COLOR
  const lightStripe =
    oklchToHex(readToken('--grammar-nodata-hatch-background')) ?? FALLBACK_HATCH_BACKGROUND
  // The light stripe sits one stroke-width beside the dark one (√2 along x at 45°).
  for (const [color, shift] of [
    [darkStripe, 0],
    [lightStripe, stroke * Math.SQRT2],
  ] as const) {
    context.strokeStyle = color
    // The diagonal plus the two corner pieces, so tiles join without seams.
    for (const offset of [-size, 0, size]) {
      context.beginPath()
      context.moveTo(offset + shift, size)
      context.lineTo(offset + shift + size, 0)
      context.stroke()
    }
  }
  return context.getImageData(0, 0, size, size)
}

/**
 * The LowConfidence stipple as an image: a dark dot in a thin light ring (two-tone, like the
 * hatch, so it reads on bright cloud and dark shadow), from the --grammar-lowconfidence-* tokens.
 */
function drawStipplePattern(): ImageData | null {
  const spacing = readPixelToken('--grammar-lowconfidence-stipple-spacing', 5) * PATTERN_PIXEL_RATIO
  const dot = readPixelToken('--grammar-lowconfidence-stipple-dot', 1) * PATTERN_PIXEL_RATIO
  const ringWidth =
    readPixelToken('--grammar-lowconfidence-stipple-ring-width', 0.75) * PATTERN_PIXEL_RATIO
  const size = Math.round(spacing)
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  const centre = size / 2
  context.fillStyle =
    oklchToHex(readToken('--grammar-lowconfidence-stipple-ring')) ?? FALLBACK_STIPPLE_RING
  context.beginPath()
  context.arc(centre, centre, dot + ringWidth, 0, Math.PI * 2)
  context.fill()
  context.fillStyle =
    oklchToHex(readToken('--grammar-lowconfidence-stipple-color')) ?? FALLBACK_STIPPLE_COLOR
  context.beginPath()
  context.arc(centre, centre, dot, 0, Math.PI * 2)
  context.fill()
  return context.getImageData(0, 0, size, size)
}

/** Adds or replaces a pattern image (replacing is how the patterns follow the theme). */
function setPatternImage(map: MaplibreMap, imageId: string, image: ImageData | null): void {
  if (!image) return
  if (map.hasImage(imageId)) {
    map.removeImage(imageId)
  }
  map.addImage(imageId, image, { pixelRatio: PATTERN_PIXEL_RATIO })
}

function applyChromeColors(map: MaplibreMap): void {
  setPatternImage(map, HATCH_IMAGE_ID, drawHatchPattern())
  setPatternImage(map, STIPPLE_IMAGE_ID, drawStipplePattern())

  const coverageColor =
    oklchToHex(readToken('--grammar-coverage-edge-color')) ?? FALLBACK_COVERAGE_COLOR
  const coverageWidth = Number.parseFloat(readToken('--grammar-coverage-edge-stroke'))
  const coverageDash = parseDashArray(readToken('--grammar-coverage-edge-dash'))
  const gridColor = oklchToHex(readToken('--grammar-resolution-ghost-color')) ?? FALLBACK_GRID_COLOR

  const coverageHalo =
    oklchToHex(readToken('--grammar-coverage-edge-halo')) ?? FALLBACK_COVERAGE_HALO
  const coverageHaloWidth = Number.parseFloat(readToken('--grammar-coverage-edge-halo-width'))
  const dashWidth = Number.isFinite(coverageWidth) ? coverageWidth : FALLBACK_COVERAGE_WIDTH
  map.setPaintProperty(COVERAGE_HALO_LAYER_ID, 'line-color', coverageHalo)
  map.setPaintProperty(
    COVERAGE_HALO_LAYER_ID,
    'line-width',
    dashWidth +
      2 * (Number.isFinite(coverageHaloWidth) ? coverageHaloWidth : FALLBACK_COVERAGE_HALO_WIDTH),
  )
  map.setPaintProperty(COVERAGE_LAYER_ID, 'line-color', coverageColor)
  map.setPaintProperty(
    COVERAGE_LAYER_ID,
    'line-width',
    Number.isFinite(coverageWidth) ? coverageWidth : FALLBACK_COVERAGE_WIDTH,
  )
  map.setPaintProperty(COVERAGE_LAYER_ID, 'line-dasharray', coverageDash ?? FALLBACK_COVERAGE_DASH)
  map.setPaintProperty(GRID_LAYER_ID, 'line-color', gridColor)
  map.setPaintProperty(GRID_LAYER_ID, 'line-width', 1)
  map.setPaintProperty(
    BLIND_SPOTS_VEIL_LAYER_ID,
    'fill-color',
    oklchToHex(readToken('--grammar-blind-spots-veil')) ?? FALLBACK_BLIND_SPOTS_VEIL,
  )
  map.setPaintProperty(
    OUT_OF_RANGE_LAYER_ID,
    'fill-color',
    oklchToHex(readToken('--grammar-out-of-range-veil')) ?? FALLBACK_OUT_OF_RANGE_VEIL,
  )
}

/**
 * Adds the coverage outline and the (initially hidden) pixel grid to the loaded map,
 * beneath the basemap labels, and keeps their colours in sync with the theme.
 */
export function addMapChrome(map: MaplibreMap): MapChromeHandle {
  const beforeId = findFirstLabelLayerId(map)
  const emptyCollection = { type: 'FeatureCollection' as const, features: [] }
  map.addSource(CLOUD_MASK_SOURCE_ID, { type: 'geojson', data: emptyCollection })
  // Patterns must exist before layers reference them; colours are refreshed below too.
  setPatternImage(map, HATCH_IMAGE_ID, drawHatchPattern())
  setPatternImage(map, STIPPLE_IMAGE_ID, drawStipplePattern())
  // The veil is the lowest chrome layer: it dims the imagery under it, never the gaps above it.
  map.addSource(BLIND_SPOTS_SOURCE_ID, {
    type: 'geojson',
    data: buildBlindSpotsFeatures(DEMO_BBOX, OUT_OF_RANGE_MARGIN_DEGREES),
  })
  map.addLayer(
    {
      id: BLIND_SPOTS_VEIL_LAYER_ID,
      type: 'fill',
      source: BLIND_SPOTS_SOURCE_ID,
      filter: ['==', ['get', 'role'], 'veil'],
      layout: { visibility: 'none' },
      paint: { 'fill-color': FALLBACK_BLIND_SPOTS_VEIL },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: OUT_OF_RANGE_LAYER_ID,
      type: 'fill',
      source: BLIND_SPOTS_SOURCE_ID,
      filter: ['==', ['get', 'role'], 'out-of-range'],
      layout: { visibility: 'none' },
      paint: { 'fill-color': FALLBACK_OUT_OF_RANGE_VEIL },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: CLOUD_MASK_HATCH_LAYER_ID,
      type: 'fill',
      source: CLOUD_MASK_SOURCE_ID,
      filter: ['in', ['get', 'category'], ['literal', [...NO_DATA_GRAMMAR_CATEGORIES]]],
      // Rectangles are pixel-aligned, so edge smoothing only adds seams where they meet.
      paint: { 'fill-pattern': HATCH_IMAGE_ID, 'fill-antialias': false },
    },
    beforeId,
  )
  map.addLayer(
    {
      id: CLOUD_MASK_STIPPLE_LAYER_ID,
      type: 'fill',
      source: CLOUD_MASK_SOURCE_ID,
      filter: ['==', ['get', 'category'], 'cloud-uncertain'],
      paint: { 'fill-pattern': STIPPLE_IMAGE_ID, 'fill-antialias': false },
    },
    beforeId,
  )
  map.addSource(COVERAGE_SOURCE_ID, {
    type: 'geojson',
    data: buildCoverageOutlineFeature(DEMO_BBOX),
  })
  map.addSource(GRID_SOURCE_ID, {
    type: 'geojson',
    data: buildPixelGridFeature(DEMO_BBOX, SENTINEL2_PIXEL_METERS),
  })
  // Halo first, so the dashes draw on top of it.
  map.addLayer(
    {
      id: COVERAGE_HALO_LAYER_ID,
      type: 'line',
      source: COVERAGE_SOURCE_ID,
      paint: {
        'line-color': FALLBACK_COVERAGE_HALO,
        'line-width': FALLBACK_COVERAGE_WIDTH + 2 * FALLBACK_COVERAGE_HALO_WIDTH,
      },
    },
    beforeId,
  )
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
    setCloudMask: (cloudMask) => {
      const source = map.getSource(CLOUD_MASK_SOURCE_ID)
      if (source && 'setData' in source && typeof source.setData === 'function') {
        source.setData(cloudMask ?? emptyCollection)
      }
    },
    setBlindSpotsView: (isOn) => {
      for (const layerId of [BLIND_SPOTS_VEIL_LAYER_ID, OUT_OF_RANGE_LAYER_ID]) {
        map.setLayoutProperty(layerId, 'visibility', isOn ? 'visible' : 'none')
      }
    },
    detach: () => window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange),
  }
}
