import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import { ANNOTATION_MARKER_LAYER_ID } from '@/features/annotations/annotation-map-layers'
import { AIR_QUALITY_STATION_LAYER_ID } from '@/features/layers/air-quality-map-layers'
import { gbifWindowFor, squareIndexOf } from '@/features/layers/gbif-records'
import { cellBounds, type GbifManifest } from '@/features/layers/gbif-records-schema'
import { readToken } from '@/features/map/map-chrome'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { oklchToHex } from '@/lib/oklch'

/**
 * GBIF records on the map: one square per 100 m square that holds a record in the window
 * around the image, darker for more records (1, 2–9, 10 or more; the legend names the steps).
 * Squares with no record are left empty: no records, not no wildlife. Drawn with MapLibre, under
 * the stations and notes. Hovering a square is reported for its tooltip and a click (or tap) for
 * its card; the hovered or selected square gets an outline. Notes and stations on top win the
 * click. Keyboard access is the busiest-squares list in the data card.
 */

export const GBIF_SOURCE_ID = 'atlas-gbif-records'
export const GBIF_FILL_LAYER_ID = 'atlas-gbif-records-fill'
export const GBIF_OUTLINE_LAYER_ID = 'atlas-gbif-records-outline'

/** Record counts at which a square steps up a shade: the legend uses the same steps. */
export const GBIF_COUNT_STEPS = [1, 2, 10] as const

const FALLBACK_RECORD_COLOR = '#7a3d6b'
const FALLBACK_OUTLINE_COLOR = '#3d1636'
/** One record is faint, 2–9 medium, 10 or more strong. */
const STEP_OPACITIES = [0.28, 0.5, 0.78] as const
const HOVERED_OUTLINE_WIDTH = 1.5
const SELECTED_OUTLINE_WIDTH = 2.5

export interface GbifLayersHandle {
  /** Draws the squares for this image's window; null hides them. */
  setManifest(manifest: GbifManifest | null, sceneId: string): void
  /** Outlines the selected square strongly, as a selected station's ring; null clears it. */
  setSelectedSquare(squareIndex: number | null): void
  /** Moves the squares just beneath this layer (the Blind spots veil, once it exists). */
  placeBeneath(beforeLayerId: string): void
  /** Stops listening for colour-scheme changes, hovers and clicks. */
  detach(): void
}

/** The squares with records in the window around this image, as polygons with their counts. */
export function buildGbifFeatures(
  manifest: GbifManifest,
  sceneId: string,
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const window = gbifWindowFor(manifest, sceneId)
  return {
    type: 'FeatureCollection',
    features: window.cells.map((cell) => {
      const [west, south, east, north] = cellBounds(
        cell.column,
        cell.row,
        manifest.studyArea,
        manifest.cellMeters,
      )
      return {
        type: 'Feature',
        properties: { squareIndex: squareIndexOf(manifest, cell), recordCount: cell.recordCount },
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
      }
    }),
  }
}

function applyGbifColors(map: MaplibreMap): void {
  map.setPaintProperty(
    GBIF_FILL_LAYER_ID,
    'fill-color',
    oklchToHex(readToken('--gbif-record')) ?? FALLBACK_RECORD_COLOR,
  )
  map.setPaintProperty(
    GBIF_OUTLINE_LAYER_ID,
    'line-color',
    oklchToHex(readToken('--gbif-record-outline')) ?? FALLBACK_OUTLINE_COLOR,
  )
}

/** The square id in a map event's first feature, if any. */
function squareIndexFromEvent(event: { features?: Array<{ properties: unknown }> }): number | null {
  const properties = event.features?.[0]?.properties
  return properties &&
    typeof properties === 'object' &&
    'squareIndex' in properties &&
    typeof properties.squareIndex === 'number'
    ? properties.squareIndex
    : null
}

/**
 * Adds the (initially empty) squares on top of the map and keeps them themed. `onHover`
 * receives the hovered square's index, or null; `onSelect` a clicked one's.
 */
export function addGbifLayers(
  map: MaplibreMap,
  {
    onHover,
    onSelect,
  }: { onHover: (squareIndex: number | null) => void; onSelect: (squareIndex: number) => void },
): GbifLayersHandle {
  const emptyCollection: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }
  // promoteId lets a square carry "hovered" and "selected" feature states under its index.
  map.addSource(GBIF_SOURCE_ID, {
    type: 'geojson',
    data: emptyCollection,
    promoteId: 'squareIndex',
  })
  const [, mediumStep, strongStep] = GBIF_COUNT_STEPS
  const [faint, medium, strong] = STEP_OPACITIES
  map.addLayer({
    id: GBIF_FILL_LAYER_ID,
    type: 'fill',
    source: GBIF_SOURCE_ID,
    paint: {
      'fill-color': FALLBACK_RECORD_COLOR,
      'fill-opacity': [
        'step',
        ['get', 'recordCount'],
        faint,
        mediumStep,
        medium,
        strongStep,
        strong,
      ],
      // Squares share edges; smoothing only adds seams between them.
      'fill-antialias': false,
    },
  })
  map.addLayer({
    id: GBIF_OUTLINE_LAYER_ID,
    type: 'line',
    source: GBIF_SOURCE_ID,
    paint: {
      'line-color': FALLBACK_OUTLINE_COLOR,
      // Only the hovered and selected squares are outlined; the rest draw no line.
      'line-width': [
        'case',
        ['boolean', ['feature-state', 'selected'], false],
        SELECTED_OUTLINE_WIDTH,
        ['boolean', ['feature-state', 'hovered'], false],
        HOVERED_OUTLINE_WIDTH,
        0,
      ],
    },
  })
  applyGbifColors(map)
  const handleColorSchemeChange = () => applyGbifColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  const setSquareFlag = (squareIndex: number | null, flag: 'hovered' | 'selected', on: boolean) => {
    if (squareIndex !== null) {
      map.setFeatureState({ source: GBIF_SOURCE_ID, id: squareIndex }, { [flag]: on })
    }
  }
  let hoveredSquareIndex: number | null = null
  let selectedSquareIndex: number | null = null
  const setHoveredSquare = (squareIndex: number | null) => {
    if (squareIndex === hoveredSquareIndex) return
    setSquareFlag(hoveredSquareIndex, 'hovered', false)
    setSquareFlag(squareIndex, 'hovered', true)
    hoveredSquareIndex = squareIndex
    onHover(squareIndex)
  }
  const setSelectedSquare = (squareIndex: number | null) => {
    setSquareFlag(selectedSquareIndex, 'selected', false)
    setSquareFlag(squareIndex, 'selected', true)
    selectedSquareIndex = squareIndex
  }
  /** Whether a note or station sits under the pointer: they're on top, so they win. */
  const isUnderMarker = (point: { x: number; y: number }) => {
    const markerLayers = [ANNOTATION_MARKER_LAYER_ID, AIR_QUALITY_STATION_LAYER_ID].filter(
      (layerId) => map.getLayer(layerId) !== undefined,
    )
    return (
      markerLayers.length > 0 &&
      map.queryRenderedFeatures([point.x, point.y], { layers: markerLayers }).length > 0
    )
  }
  const handleSquareHover = (event: {
    point: { x: number; y: number }
    features?: Array<{ properties: unknown }>
  }) => {
    if (isUnderMarker(event.point)) {
      setHoveredSquare(null)
      return
    }
    map.getCanvas().style.cursor = 'pointer'
    setHoveredSquare(squareIndexFromEvent(event))
  }
  const handleSquareLeave = () => {
    map.getCanvas().style.cursor = ''
    setHoveredSquare(null)
  }
  const handleSquareClick = (event: {
    point: { x: number; y: number }
    features?: Array<{ properties: unknown }>
  }) => {
    const squareIndex = squareIndexFromEvent(event)
    if (squareIndex !== null && !isUnderMarker(event.point)) onSelect(squareIndex)
  }
  map.on('mousemove', GBIF_FILL_LAYER_ID, handleSquareHover)
  map.on('mouseleave', GBIF_FILL_LAYER_ID, handleSquareLeave)
  map.on('click', GBIF_FILL_LAYER_ID, handleSquareClick)

  return {
    setManifest: (manifest, sceneId) => {
      setHoveredSquare(null)
      map
        .getSource<GeoJSONSource>(GBIF_SOURCE_ID)
        ?.setData(manifest ? buildGbifFeatures(manifest, sceneId) : emptyCollection)
      // New data: the selection's feature state is re-applied under the same index.
      setSelectedSquare(selectedSquareIndex)
    },
    setSelectedSquare,
    placeBeneath: (beforeLayerId) => {
      if (!map.getLayer(beforeLayerId)) return
      for (const layerId of [GBIF_FILL_LAYER_ID, GBIF_OUTLINE_LAYER_ID]) {
        map.moveLayer(layerId, beforeLayerId)
      }
    },
    detach: () => {
      window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)
      map.off('mousemove', GBIF_FILL_LAYER_ID, handleSquareHover)
      map.off('mouseleave', GBIF_FILL_LAYER_ID, handleSquareLeave)
      map.off('click', GBIF_FILL_LAYER_ID, handleSquareClick)
    },
  }
}
