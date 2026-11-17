import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import {
  describeSourceImage,
  isAnnotationStale,
  roughSizeDiameterMeters,
} from '@/features/annotations/annotation-format'
import {
  annotationMarkerShapes,
  type MarkerShape,
} from '@/features/annotations/annotation-marker-shapes'
import {
  type Annotation,
  type AnnotationKind,
  annotationKinds,
} from '@/features/annotations/annotation-schema'
import { readToken } from '@/features/map/map-chrome'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { circleRing } from '@/lib/geo'
import { oklchToHex } from '@/lib/oklch'

/**
 * Notes on the map, drawn with MapLibre above everything else (they are people's notes,
 * not part of the imagery): a soft circle for "roughly how big?" and a marker whose shape
 * tells the kind. Notes made on another image are faded and labelled with that image's date.
 * Keyboard and screen-reader access is through the list in the panel.
 */

export const ANNOTATION_MARKER_SOURCE_ID = 'atlas-annotation-markers'
export const ANNOTATION_MARKER_LAYER_ID = 'atlas-annotation-markers-symbol'
export const ANNOTATION_EXTENT_SOURCE_ID = 'atlas-annotation-extents'
export const ANNOTATION_EXTENT_LAYER_ID = 'atlas-annotation-extents-fill'

/** Icons are drawn at 2× so they stay crisp on high-density screens. */
const ICON_PIXEL_RATIO = 2
const ICON_SIZE_CSS_PIXELS = 22
const SELECTED_ICON_SCALE = 1.35
/** The basemap's glyphs (OpenFreeMap) include this font. */
const LABEL_FONT = ['Noto Sans Regular']

const FALLBACK_MARKER_COLOR = '#00768a'
const FALLBACK_MARKER_HALO = '#fcfcfc'
const FALLBACK_STALE_OPACITY = 0.55
const FALLBACK_EXTENT_OPACITY = 0.18

export interface AnnotationMapFeatures {
  markers: GeoJSON.FeatureCollection<GeoJSON.Point>
  extents: GeoJSON.FeatureCollection<GeoJSON.Polygon>
}

export interface AnnotationLayersHandle {
  setFeatures(features: AnnotationMapFeatures): void
  /** Stops listening for colour-scheme changes and clicks. */
  detach(): void
}

export function markerIconId(kind: AnnotationKind): string {
  return `atlas-annotation-${kind}`
}

/**
 * Map features for the notes. `imageOnScreenSceneId` decides which are stale; the selected
 * note is drawn larger and on top.
 */
export function buildAnnotationMapFeatures(
  annotations: readonly Annotation[],
  imageOnScreenSceneId: string | null,
  selectedAnnotationId: string | null,
): AnnotationMapFeatures {
  const markers: GeoJSON.Feature<GeoJSON.Point>[] = []
  const extents: GeoJSON.Feature<GeoJSON.Polygon>[] = []
  for (const annotation of annotations) {
    const isStale = isAnnotationStale(annotation, imageOnScreenSceneId)
    const isSelected = annotation.id === selectedAnnotationId
    markers.push({
      type: 'Feature',
      properties: {
        annotationId: annotation.id,
        iconId: markerIconId(annotation.kind),
        isStale,
        isSelected,
        staleLabel: isStale ? describeSourceImage(annotation) : '',
      },
      geometry: { type: 'Point', coordinates: [...annotation.target.point] },
    })
    const diameterMeters = roughSizeDiameterMeters[annotation.target.roughSize]
    if (diameterMeters > 0) {
      extents.push({
        type: 'Feature',
        properties: { annotationId: annotation.id, isStale },
        geometry: {
          type: 'Polygon',
          coordinates: [circleRing(annotation.target.point, diameterMeters / 2)],
        },
      })
    }
  }
  return {
    markers: { type: 'FeatureCollection', features: markers },
    extents: { type: 'FeatureCollection', features: extents },
  }
}

function traceShape(context: CanvasRenderingContext2D, shape: MarkerShape, size: number): void {
  context.beginPath()
  if (shape.form === 'circle') {
    context.arc(size / 2, size / 2, shape.radius * size, 0, Math.PI * 2)
    return
  }
  shape.points.forEach(([x, y], pointIndex) => {
    if (pointIndex === 0) {
      context.moveTo(x * size, y * size)
    } else {
      context.lineTo(x * size, y * size)
    }
  })
  context.closePath()
}

/** One kind's marker: the shape in the marker colour inside a halo, from the tokens. */
function drawMarkerIcon(kind: AnnotationKind): ImageData | null {
  const size = ICON_SIZE_CSS_PIXELS * ICON_PIXEL_RATIO
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  context.lineJoin = 'round'
  const markerColor = oklchToHex(readToken('--annotation-marker-color')) ?? FALLBACK_MARKER_COLOR
  const haloColor = oklchToHex(readToken('--annotation-marker-halo')) ?? FALLBACK_MARKER_HALO
  const shape = annotationMarkerShapes[kind]

  traceShape(context, shape, size)
  context.strokeStyle = haloColor
  context.lineWidth = (shape.isFilled ? 3 : 5) * ICON_PIXEL_RATIO
  context.stroke()
  if (shape.isFilled) {
    context.fillStyle = markerColor
    context.fill()
  } else {
    context.strokeStyle = markerColor
    context.lineWidth = 2 * ICON_PIXEL_RATIO
    context.stroke()
  }
  return context.getImageData(0, 0, size, size)
}

function readNumberToken(name: string, fallback: number): number {
  const value = Number.parseFloat(readToken(name))
  return Number.isFinite(value) ? value : fallback
}

function applyAnnotationColors(map: MaplibreMap): void {
  for (const kind of annotationKinds) {
    const icon = drawMarkerIcon(kind)
    if (!icon) continue
    if (map.hasImage(markerIconId(kind))) {
      map.removeImage(markerIconId(kind))
    }
    map.addImage(markerIconId(kind), icon, { pixelRatio: ICON_PIXEL_RATIO })
  }
  const staleOpacity = readNumberToken('--grammar-stale-opacity', FALLBACK_STALE_OPACITY)
  const extentOpacity = readNumberToken('--annotation-extent-opacity', FALLBACK_EXTENT_OPACITY)
  const markerColor = oklchToHex(readToken('--annotation-marker-color')) ?? FALLBACK_MARKER_COLOR
  const haloColor = oklchToHex(readToken('--annotation-marker-halo')) ?? FALLBACK_MARKER_HALO

  map.setPaintProperty(ANNOTATION_EXTENT_LAYER_ID, 'fill-color', markerColor)
  map.setPaintProperty(ANNOTATION_EXTENT_LAYER_ID, 'fill-opacity', [
    'case',
    ['get', 'isStale'],
    extentOpacity * staleOpacity,
    extentOpacity,
  ])
  map.setPaintProperty(ANNOTATION_MARKER_LAYER_ID, 'icon-opacity', [
    'case',
    ['get', 'isStale'],
    staleOpacity,
    1,
  ])
  map.setPaintProperty(ANNOTATION_MARKER_LAYER_ID, 'text-color', markerColor)
  map.setPaintProperty(ANNOTATION_MARKER_LAYER_ID, 'text-halo-color', haloColor)
}

/**
 * Adds the note layers on top of the map and keeps their colours in sync with the theme.
 * `onSelect` receives the id of a clicked marker.
 */
export function addAnnotationLayers(
  map: MaplibreMap,
  onSelect: (annotationId: string) => void,
): AnnotationLayersHandle {
  const emptyCollection: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }
  map.addSource(ANNOTATION_EXTENT_SOURCE_ID, { type: 'geojson', data: emptyCollection })
  map.addSource(ANNOTATION_MARKER_SOURCE_ID, { type: 'geojson', data: emptyCollection })
  map.addLayer({
    id: ANNOTATION_EXTENT_LAYER_ID,
    type: 'fill',
    source: ANNOTATION_EXTENT_SOURCE_ID,
    paint: { 'fill-antialias': true },
  })
  map.addLayer({
    id: ANNOTATION_MARKER_LAYER_ID,
    type: 'symbol',
    source: ANNOTATION_MARKER_SOURCE_ID,
    layout: {
      'icon-image': ['get', 'iconId'],
      'icon-size': ['case', ['get', 'isSelected'], SELECTED_ICON_SCALE, 1],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['case', ['get', 'isSelected'], 1, 0],
      // Faded notes also say which image they were made on: fading alone would be colour-only.
      'text-field': ['get', 'staleLabel'],
      'text-font': LABEL_FONT,
      'text-size': 11,
      'text-anchor': 'top',
      'text-offset': [0, 1.1],
      'text-optional': true,
    },
    paint: { 'text-halo-width': 1.5 },
  })
  applyAnnotationColors(map)

  const handleColorSchemeChange = () => applyAnnotationColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  const handleMarkerClick = (event: { features?: Array<{ properties: unknown }> }) => {
    const properties = event.features?.[0]?.properties
    if (
      properties &&
      typeof properties === 'object' &&
      'annotationId' in properties &&
      typeof properties.annotationId === 'string'
    ) {
      onSelect(properties.annotationId)
    }
  }
  const showPointer = () => {
    map.getCanvas().style.cursor = 'pointer'
  }
  const hidePointer = () => {
    map.getCanvas().style.cursor = ''
  }
  map.on('click', ANNOTATION_MARKER_LAYER_ID, handleMarkerClick)
  map.on('mouseenter', ANNOTATION_MARKER_LAYER_ID, showPointer)
  map.on('mouseleave', ANNOTATION_MARKER_LAYER_ID, hidePointer)

  return {
    setFeatures: ({ markers, extents }) => {
      map.getSource<GeoJSONSource>(ANNOTATION_MARKER_SOURCE_ID)?.setData(markers)
      map.getSource<GeoJSONSource>(ANNOTATION_EXTENT_SOURCE_ID)?.setData(extents)
    },
    detach: () => {
      window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)
      map.off('click', ANNOTATION_MARKER_LAYER_ID, handleMarkerClick)
      map.off('mouseenter', ANNOTATION_MARKER_LAYER_ID, showPointer)
      map.off('mouseleave', ANNOTATION_MARKER_LAYER_ID, hidePointer)
    },
  }
}
