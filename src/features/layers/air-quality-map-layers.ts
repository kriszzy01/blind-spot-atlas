import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import type { AirQualityManifest } from '@/features/layers/openaq-stations-schema'
import { parseDashArray, readToken } from '@/features/map/map-chrome'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { circleRing } from '@/lib/geo'
import { oklchToHex } from '@/lib/oklch'

/**
 * Air-quality stations on the map, drawn with MapLibre: a diamond per station (filled for a
 * monitor, hollow for a sensor) and a light dashed ring for the assumed reach around it. The
 * rings are our simplification, so they are lighter than anything measured, and unfilled:
 * overlapping fills would darken where rings meet, as if more were measured there. Added
 * before the notes, so notes stay on top. Keyboard and screen-reader access is the station
 * list in the panel's data card.
 */

export const AIR_QUALITY_STATION_SOURCE_ID = 'atlas-air-quality-stations'
export const AIR_QUALITY_STATION_LAYER_ID = 'atlas-air-quality-stations-symbol'
export const AIR_QUALITY_REACH_SOURCE_ID = 'atlas-air-quality-reach'
export const AIR_QUALITY_REACH_EDGE_LAYER_ID = 'atlas-air-quality-reach-edge'
/** A light line under the dashes, so the ring reads on dark imagery as well as the basemap. */
export const AIR_QUALITY_REACH_CASING_LAYER_ID = 'atlas-air-quality-reach-casing'
const MONITOR_ICON_ID = 'atlas-air-quality-monitor'
const SENSOR_ICON_ID = 'atlas-air-quality-sensor'

/** Icons are drawn at 2× so they stay crisp on high-density screens. */
const ICON_PIXEL_RATIO = 2
const ICON_CANVAS_CSS_PIXELS = 20
/** Half the diamond's diagonal. */
const DIAMOND_HALF_CSS_PIXELS = 6.5
const DIAMOND_HALO_CSS_PIXELS = 2
const SENSOR_STROKE_CSS_PIXELS = 2
const REACH_RING_VERTICES = 64

const FALLBACK_STATION_COLOR = '#3f4a5c'
const FALLBACK_STATION_HALO = '#fcfcfc'
const FALLBACK_REACH_EDGE = '#3f4a5ccc'
const FALLBACK_REACH_CASING = '#fcfcfc99'
const REACH_EDGE_WIDTH = 1.25
const REACH_CASING_WIDTH = 2.5
const FALLBACK_REACH_DASH: [number, number] = [3, 3]

export interface AirQualityMapFeatures {
  stations: GeoJSON.FeatureCollection<GeoJSON.Point>
  reach: GeoJSON.FeatureCollection<GeoJSON.Polygon>
}

export interface AirQualityLayersHandle {
  /** Draws these stations and their assumed reach; null hides them. */
  setManifest(manifest: AirQualityManifest | null): void
  /** Stops listening for colour-scheme changes. The map's own teardown removes the layers. */
  detach(): void
}

const emptyFeatures = (): AirQualityMapFeatures => ({
  stations: { type: 'FeatureCollection', features: [] },
  reach: { type: 'FeatureCollection', features: [] },
})

/** Map features for the stations: one point each, and one ring of the assumed reach. */
export function buildAirQualityMapFeatures(manifest: AirQualityManifest): AirQualityMapFeatures {
  const features = emptyFeatures()
  for (const station of manifest.stations) {
    features.stations.features.push({
      type: 'Feature',
      properties: {
        locationId: station.locationId,
        iconId: station.isReferenceMonitor ? MONITOR_ICON_ID : SENSOR_ICON_ID,
      },
      geometry: { type: 'Point', coordinates: [...station.position] },
    })
    features.reach.features.push({
      type: 'Feature',
      properties: { locationId: station.locationId },
      geometry: {
        type: 'Polygon',
        coordinates: [
          circleRing(station.position, manifest.assumedReachMeters, REACH_RING_VERTICES),
        ],
      },
    })
  }
  return features
}

function tokenHex(tokenName: string, fallback: string): string {
  return oklchToHex(readToken(tokenName)) ?? fallback
}

/** A diamond with a halo: filled for a monitor, hollow (halo inside) for a sensor. */
function drawStationIcon(isMonitor: boolean): ImageData | null {
  const ratio = ICON_PIXEL_RATIO
  const size = ICON_CANVAS_CSS_PIXELS * ratio
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  const centre = size / 2
  const stationColor = tokenHex('--air-quality-station', FALLBACK_STATION_COLOR)
  const haloColor = tokenHex('--air-quality-station-halo', FALLBACK_STATION_HALO)
  const traceDiamond = (halfDiagonal: number) => {
    context.beginPath()
    context.moveTo(centre, centre - halfDiagonal)
    context.lineTo(centre + halfDiagonal, centre)
    context.lineTo(centre, centre + halfDiagonal)
    context.lineTo(centre - halfDiagonal, centre)
    context.closePath()
  }
  // The halo lifts the diamond off imagery and the pale basemap alike.
  traceDiamond((DIAMOND_HALF_CSS_PIXELS + DIAMOND_HALO_CSS_PIXELS) * ratio)
  context.fillStyle = haloColor
  context.fill()
  traceDiamond(DIAMOND_HALF_CSS_PIXELS * ratio)
  context.fillStyle = stationColor
  context.fill()
  if (!isMonitor) {
    traceDiamond((DIAMOND_HALF_CSS_PIXELS - SENSOR_STROKE_CSS_PIXELS) * ratio)
    context.fillStyle = haloColor
    context.fill()
  }
  return context.getImageData(0, 0, size, size)
}

/** Adds or replaces both station icons (replacing is how they follow the theme). */
function setStationIcons(map: MaplibreMap): void {
  for (const [iconId, isMonitor] of [
    [MONITOR_ICON_ID, true],
    [SENSOR_ICON_ID, false],
  ] as const) {
    const icon = drawStationIcon(isMonitor)
    if (!icon) continue
    if (map.hasImage(iconId)) {
      map.removeImage(iconId)
    }
    map.addImage(iconId, icon, { pixelRatio: ICON_PIXEL_RATIO })
  }
}

function applyAirQualityColors(map: MaplibreMap): void {
  setStationIcons(map)
  map.setPaintProperty(
    AIR_QUALITY_REACH_CASING_LAYER_ID,
    'line-color',
    tokenHex('--air-quality-reach-casing', FALLBACK_REACH_CASING),
  )
  map.setPaintProperty(
    AIR_QUALITY_REACH_EDGE_LAYER_ID,
    'line-color',
    tokenHex('--air-quality-reach-edge', FALLBACK_REACH_EDGE),
  )
  map.setPaintProperty(
    AIR_QUALITY_REACH_EDGE_LAYER_ID,
    'line-dasharray',
    parseDashArray(readToken('--air-quality-reach-dash')) ?? FALLBACK_REACH_DASH,
  )
}

/** Adds the (initially empty) station layers on top of the map and keeps them themed. */
export function addAirQualityLayers(map: MaplibreMap): AirQualityLayersHandle {
  const { stations, reach } = emptyFeatures()
  map.addSource(AIR_QUALITY_REACH_SOURCE_ID, { type: 'geojson', data: reach })
  map.addSource(AIR_QUALITY_STATION_SOURCE_ID, { type: 'geojson', data: stations })
  map.addLayer({
    id: AIR_QUALITY_REACH_CASING_LAYER_ID,
    type: 'line',
    source: AIR_QUALITY_REACH_SOURCE_ID,
    paint: { 'line-color': FALLBACK_REACH_CASING, 'line-width': REACH_CASING_WIDTH },
  })
  map.addLayer({
    id: AIR_QUALITY_REACH_EDGE_LAYER_ID,
    type: 'line',
    source: AIR_QUALITY_REACH_SOURCE_ID,
    paint: {
      'line-color': FALLBACK_REACH_EDGE,
      'line-width': REACH_EDGE_WIDTH,
      'line-dasharray': FALLBACK_REACH_DASH,
    },
  })
  // Icons must exist before the symbol layer references them.
  setStationIcons(map)
  map.addLayer({
    id: AIR_QUALITY_STATION_LAYER_ID,
    type: 'symbol',
    source: AIR_QUALITY_STATION_SOURCE_ID,
    layout: {
      'icon-image': ['get', 'iconId'],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  })
  applyAirQualityColors(map)

  const handleColorSchemeChange = () => applyAirQualityColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  return {
    setManifest: (manifest) => {
      const features = manifest ? buildAirQualityMapFeatures(manifest) : emptyFeatures()
      map.getSource<GeoJSONSource>(AIR_QUALITY_STATION_SOURCE_ID)?.setData(features.stations)
      map.getSource<GeoJSONSource>(AIR_QUALITY_REACH_SOURCE_ID)?.setData(features.reach)
    },
    detach: () => window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange),
  }
}
