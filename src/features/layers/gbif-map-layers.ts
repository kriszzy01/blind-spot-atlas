import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import { gbifWindowFor } from '@/features/layers/gbif-records'
import { cellBounds, type GbifManifest } from '@/features/layers/gbif-records-schema'
import { readToken } from '@/features/map/map-chrome'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { oklchToHex } from '@/lib/oklch'

/**
 * GBIF records on the map: one square per 100 m square that holds a record in the window
 * around the image, darker for more records (1, 2–9, 10 or more; the legend names the steps).
 * Squares with no record are left empty: no records, not no wildlife. Drawn with MapLibre, under
 * the stations and notes. The data card states the counts in words.
 */

export const GBIF_SOURCE_ID = 'atlas-gbif-records'
export const GBIF_FILL_LAYER_ID = 'atlas-gbif-records-fill'

/** Record counts at which a square steps up a shade: the legend uses the same steps. */
export const GBIF_COUNT_STEPS = [1, 2, 10] as const

const FALLBACK_RECORD_COLOR = '#7a3d6b'
/** One record is faint, 2–9 medium, 10 or more strong. */
const STEP_OPACITIES = [0.28, 0.5, 0.78] as const

export interface GbifLayersHandle {
  /** Draws the squares for this image's window; null hides them. */
  setManifest(manifest: GbifManifest | null, sceneId: string): void
  /** Moves the squares just beneath this layer (the Blind spots veil, once it exists). */
  placeBeneath(beforeLayerId: string): void
  /** Stops listening for colour-scheme changes. The map's own teardown removes the layer. */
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
    features: window.cells.map(([column, row, recordCount]) => {
      const [west, south, east, north] = cellBounds(
        column,
        row,
        manifest.studyArea,
        manifest.cellMeters,
      )
      return {
        type: 'Feature',
        properties: { recordCount },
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
}

/** Adds the (initially empty) squares on top of the map and keeps them themed. */
export function addGbifLayers(map: MaplibreMap): GbifLayersHandle {
  const emptyCollection: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }
  map.addSource(GBIF_SOURCE_ID, { type: 'geojson', data: emptyCollection })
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
  applyGbifColors(map)
  const handleColorSchemeChange = () => applyGbifColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  return {
    setManifest: (manifest, sceneId) => {
      map
        .getSource<GeoJSONSource>(GBIF_SOURCE_ID)
        ?.setData(manifest ? buildGbifFeatures(manifest, sceneId) : emptyCollection)
    },
    placeBeneath: (beforeLayerId) => {
      if (map.getLayer(beforeLayerId)) map.moveLayer(GBIF_FILL_LAYER_ID, beforeLayerId)
    },
    detach: () => window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange),
  }
}
