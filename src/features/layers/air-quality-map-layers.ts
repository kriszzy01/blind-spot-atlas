import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import { ANNOTATION_MARKER_LAYER_ID } from '@/features/annotations/annotation-map-layers'
import { stationReadingOn } from '@/features/layers/openaq-stations'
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
 * before the notes, so notes stay on top. Hovering a diamond is reported for its tooltip and a
 * click (or tap) for its card; the hovered or selected station's ring draws stronger, so
 * overlapping rings can be told apart. Keyboard and screen-reader access is the station list
 * in the panel's data card.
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
const ICON_CANVAS_CSS_PIXELS = 26
/** Half the diamond's diagonal: 18 px across, close to the 24 px note badges without competing. */
const DIAMOND_HALF_CSS_PIXELS = 9
const DIAMOND_HALO_CSS_PIXELS = 2.5
const SENSOR_STROKE_CSS_PIXELS = 2.5
const REACH_RING_VERTICES = 64

const FALLBACK_STATION_COLOR = '#3f4a5c'
const FALLBACK_STATION_HALO = '#fcfcfc'
const FALLBACK_SILENT_STATION_COLOR = '#9a9ea6'
const SILENT_STRIKE_CSS_PIXELS = 3
const FALLBACK_REACH_EDGE = '#3f4a5ccc'
const FALLBACK_REACH_CASING = '#fcfcfc99'
const REACH_EDGE_WIDTH = 1.25
const REACH_CASING_WIDTH = 2.5
const HOVERED_REACH_EDGE_WIDTH = 2.25
const HOVERED_REACH_CASING_WIDTH = 4
/**
 * In the Blind spots view, a station outside the study area is muted by the out-of-range
 * veil; its whole ring fades to about the same strength, the part inside the study area too,
 * so ring and diamond match. Still drawn: that reach counts toward the area's coverage.
 */
const MUTED_REACH_OPACITY = 0.35

type FeatureStateFlag = ['boolean', ['feature-state', string], boolean]

/** A width that grows while the ring's station is hovered or selected (its feature state). */
function widthWhileMarked(
  width: number,
  markedWidth: number,
): ['case', ['any', FeatureStateFlag, FeatureStateFlag], number, number] {
  return [
    'case',
    [
      'any',
      ['boolean', ['feature-state', 'hovered'], false],
      ['boolean', ['feature-state', 'selected'], false],
    ],
    markedWidth,
    width,
  ]
}
const FALLBACK_REACH_DASH: [number, number] = [3, 3]

export interface AirQualityMapFeatures {
  stations: GeoJSON.FeatureCollection<GeoJSON.Point>
  reach: GeoJSON.FeatureCollection<GeoJSON.Polygon>
}

export interface AirQualityLayersHandle {
  /** Draws these stations and their assumed reach; null hides them. */
  setManifest(manifest: AirQualityManifest | null, sceneId: string): void
  /**
   * Moves the station layers just beneath this layer, keeping their order. Used to put them
   * under the Blind spots view's out-of-range veil, which arrives after them.
   */
  placeBeneath(beforeLayerId: string): void
  /** In the Blind spots view, fades the rings of stations outside the study area. */
  setBlindSpotsView(isOn: boolean): void
  /** Draws the selected station's ring strong, as while hovered; null clears it. */
  setSelectedStation(locationId: number | null): void
  /** Stops listening for colour-scheme changes. The map's own teardown removes the layers. */
  detach(): void
}

const emptyFeatures = (): AirQualityMapFeatures => ({
  stations: { type: 'FeatureCollection', features: [] },
  reach: { type: 'FeatureCollection', features: [] },
})

/**
 * Map features for the stations around one image: a diamond for each station running then
 * (muted and struck through when it was silent that day), and a ring of the assumed reach only
 * for those with a reading. A station not running yet isn't drawn: it wasn't there.
 */
export function buildAirQualityMapFeatures(
  manifest: AirQualityManifest,
  sceneId: string,
): AirQualityMapFeatures {
  const features = emptyFeatures()
  for (const station of manifest.stations) {
    const { status } = stationReadingOn(station, sceneId)
    if (status === 'not-running-yet') continue
    const isSilent = status === 'silent'
    features.stations.features.push({
      type: 'Feature',
      properties: {
        locationId: station.locationId,
        iconId: stationIconId(station.isReferenceMonitor, isSilent),
      },
      geometry: { type: 'Point', coordinates: [...station.position] },
    })
    // No reading, no reach: a silent station's ring would claim air it didn't measure.
    if (isSilent) continue
    features.reach.features.push({
      type: 'Feature',
      properties: {
        locationId: station.locationId,
        isOutsideStudyArea: station.distanceToStudyAreaMeters > 0,
      },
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

function stationIconId(isMonitor: boolean, isSilent: boolean): string {
  return `${isMonitor ? MONITOR_ICON_ID : SENSOR_ICON_ID}${isSilent ? '-silent' : ''}`
}

/**
 * A diamond with a halo: filled for a monitor, hollow (halo inside) for a sensor. A station
 * silent that day is muted and struck through, so silence reads by shape, not colour alone.
 */
function drawStationIcon(isMonitor: boolean, isSilent: boolean): ImageData | null {
  const ratio = ICON_PIXEL_RATIO
  const size = ICON_CANVAS_CSS_PIXELS * ratio
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  const centre = size / 2
  const stationColor = isSilent
    ? tokenHex('--air-quality-station-silent', FALLBACK_SILENT_STATION_COLOR)
    : tokenHex('--air-quality-station', FALLBACK_STATION_COLOR)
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
  if (isSilent) {
    // A halo-coloured stroke, corner to corner: "off", on either kind of diamond.
    const reach = (DIAMOND_HALF_CSS_PIXELS + DIAMOND_HALO_CSS_PIXELS) * ratio * 0.75
    context.beginPath()
    context.moveTo(centre - reach, centre - reach)
    context.lineTo(centre + reach, centre + reach)
    context.lineWidth = SILENT_STRIKE_CSS_PIXELS * ratio
    context.strokeStyle = haloColor
    context.stroke()
    context.lineWidth = (SILENT_STRIKE_CSS_PIXELS / 2) * ratio
    context.strokeStyle = stationColor
    context.stroke()
  }
  return context.getImageData(0, 0, size, size)
}

/** Adds or replaces the station icons (replacing is how they follow the theme). */
function setStationIcons(map: MaplibreMap): void {
  for (const isMonitor of [true, false]) {
    for (const isSilent of [false, true]) {
      const iconId = stationIconId(isMonitor, isSilent)
      const icon = drawStationIcon(isMonitor, isSilent)
      if (!icon) continue
      if (map.hasImage(iconId)) {
        map.removeImage(iconId)
      }
      map.addImage(iconId, icon, { pixelRatio: ICON_PIXEL_RATIO })
    }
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

/** The station id in a map event's first feature, if any. */
function locationIdFromEvent(event: { features?: Array<{ properties: unknown }> }): number | null {
  const properties = event.features?.[0]?.properties
  return properties &&
    typeof properties === 'object' &&
    'locationId' in properties &&
    typeof properties.locationId === 'number'
    ? properties.locationId
    : null
}

/**
 * Adds the (initially empty) station layers on top of the map and keeps them themed.
 * `onHover` receives the hovered station's location id, or null; `onSelect` a clicked one's.
 */
export function addAirQualityLayers(
  map: MaplibreMap,
  {
    onHover,
    onSelect,
  }: { onHover: (locationId: number | null) => void; onSelect: (locationId: number) => void },
): AirQualityLayersHandle {
  const { stations, reach } = emptyFeatures()
  // promoteId lets a ring carry the "hovered" feature state under its station's id.
  map.addSource(AIR_QUALITY_REACH_SOURCE_ID, {
    type: 'geojson',
    data: reach,
    promoteId: 'locationId',
  })
  map.addSource(AIR_QUALITY_STATION_SOURCE_ID, { type: 'geojson', data: stations })
  map.addLayer({
    id: AIR_QUALITY_REACH_CASING_LAYER_ID,
    type: 'line',
    source: AIR_QUALITY_REACH_SOURCE_ID,
    paint: {
      'line-color': FALLBACK_REACH_CASING,
      'line-width': widthWhileMarked(REACH_CASING_WIDTH, HOVERED_REACH_CASING_WIDTH),
    },
  })
  map.addLayer({
    id: AIR_QUALITY_REACH_EDGE_LAYER_ID,
    type: 'line',
    source: AIR_QUALITY_REACH_SOURCE_ID,
    paint: {
      'line-color': FALLBACK_REACH_EDGE,
      'line-width': widthWhileMarked(REACH_EDGE_WIDTH, HOVERED_REACH_EDGE_WIDTH),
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

  let hoveredLocationId: number | null = null
  // Report changes only (mousemove fires on every pixel), and move the ring's emphasis along.
  const setHoveredLocation = (locationId: number | null) => {
    if (locationId === hoveredLocationId) return
    if (hoveredLocationId !== null) {
      map.setFeatureState(
        { source: AIR_QUALITY_REACH_SOURCE_ID, id: hoveredLocationId },
        { hovered: false },
      )
    }
    if (locationId !== null) {
      map.setFeatureState(
        { source: AIR_QUALITY_REACH_SOURCE_ID, id: locationId },
        { hovered: true },
      )
    }
    hoveredLocationId = locationId
    onHover(locationId)
  }
  const handleStationHover = (event: { features?: Array<{ properties: unknown }> }) => {
    map.getCanvas().style.cursor = 'pointer'
    setHoveredLocation(locationIdFromEvent(event))
  }
  const handleStationLeave = () => {
    map.getCanvas().style.cursor = ''
    setHoveredLocation(null)
  }
  // A click (or tap) opens the station's card, unless a note marker sits on top: notes win.
  const handleStationClick = (event: {
    point: { x: number; y: number }
    features?: Array<{ properties: unknown }>
  }) => {
    const isOnNote =
      map.getLayer(ANNOTATION_MARKER_LAYER_ID) !== undefined &&
      map.queryRenderedFeatures([event.point.x, event.point.y], {
        layers: [ANNOTATION_MARKER_LAYER_ID],
      }).length > 0
    const locationId = locationIdFromEvent(event)
    if (!isOnNote && locationId !== null) onSelect(locationId)
  }
  map.on('mousemove', AIR_QUALITY_STATION_LAYER_ID, handleStationHover)
  map.on('mouseleave', AIR_QUALITY_STATION_LAYER_ID, handleStationLeave)
  map.on('click', AIR_QUALITY_STATION_LAYER_ID, handleStationClick)

  let selectedLocationId: number | null = null
  const setSelectedLocation = (locationId: number | null) => {
    if (selectedLocationId !== null) {
      map.setFeatureState(
        { source: AIR_QUALITY_REACH_SOURCE_ID, id: selectedLocationId },
        { selected: false },
      )
    }
    if (locationId !== null) {
      map.setFeatureState(
        { source: AIR_QUALITY_REACH_SOURCE_ID, id: locationId },
        { selected: true },
      )
    }
    selectedLocationId = locationId
  }

  return {
    setManifest: (manifest, sceneId) => {
      setHoveredLocation(null)
      const features = manifest ? buildAirQualityMapFeatures(manifest, sceneId) : emptyFeatures()
      map.getSource<GeoJSONSource>(AIR_QUALITY_STATION_SOURCE_ID)?.setData(features.stations)
      map.getSource<GeoJSONSource>(AIR_QUALITY_REACH_SOURCE_ID)?.setData(features.reach)
      // New data: the selection's feature state is re-applied under the same id.
      setSelectedLocation(selectedLocationId)
    },
    setSelectedStation: setSelectedLocation,
    setBlindSpotsView: (isOn) => {
      for (const layerId of [AIR_QUALITY_REACH_CASING_LAYER_ID, AIR_QUALITY_REACH_EDGE_LAYER_ID]) {
        map.setPaintProperty(
          layerId,
          'line-opacity',
          isOn ? ['case', ['get', 'isOutsideStudyArea'], MUTED_REACH_OPACITY, 1] : 1,
        )
      }
    },
    placeBeneath: (beforeLayerId) => {
      if (!map.getLayer(beforeLayerId)) return
      // Bottom to top, each moved just under the target, so they keep their own order.
      for (const layerId of [
        AIR_QUALITY_REACH_CASING_LAYER_ID,
        AIR_QUALITY_REACH_EDGE_LAYER_ID,
        AIR_QUALITY_STATION_LAYER_ID,
      ]) {
        map.moveLayer(layerId, beforeLayerId)
      }
    },
    detach: () => {
      window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)
      map.off('mousemove', AIR_QUALITY_STATION_LAYER_ID, handleStationHover)
      map.off('mouseleave', AIR_QUALITY_STATION_LAYER_ID, handleStationLeave)
      map.off('click', AIR_QUALITY_STATION_LAYER_ID, handleStationClick)
    },
  }
}
