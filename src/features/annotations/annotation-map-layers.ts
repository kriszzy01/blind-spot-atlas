import { Clock3Icon } from 'lucide-react'
import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import {
  annotationKindColorVars,
  isAnnotationStale,
  roughSizeDiameterMeters,
} from '@/features/annotations/annotation-format'
import { readIconElements } from '@/features/annotations/annotation-icon-elements'
import { annotationKindIcons } from '@/features/annotations/annotation-kind-icons'
import {
  type Annotation,
  type AnnotationKind,
  annotationKinds,
} from '@/features/annotations/annotation-schema'
import { parseDashArray, readToken } from '@/features/map/map-chrome'
import { COLOR_SCHEME_CHANGE_EVENT } from '@/lib/color-scheme'
import { circleRing } from '@/lib/geo'
import { oklchToHex } from '@/lib/oklch'

/**
 * Notes on the map, drawn with MapLibre above everything else (they are people's notes,
 * not part of the imagery). Each marker is a round badge with its kind's lucide icon and
 * hue; the selected note fills solid; a note made on another image fades and carries a
 * small clock. The dashed "roughly how big?" ring shows only for the hovered or selected
 * note. Hover and click are reported to React, which draws the tooltip and popup.
 * Keyboard and screen-reader access is through the list in the panel.
 */

export const ANNOTATION_MARKER_SOURCE_ID = 'atlas-annotation-markers'
export const ANNOTATION_MARKER_LAYER_ID = 'atlas-annotation-markers-symbol'
export const ANNOTATION_EXTENT_SOURCE_ID = 'atlas-annotation-extents'
export const ANNOTATION_EXTENT_LAYER_ID = 'atlas-annotation-extents-fill'
export const ANNOTATION_EXTENT_RING_LAYER_ID = 'atlas-annotation-extents-ring'

/** Badges are drawn at 2× so they stay crisp on high-density screens. */
const ICON_PIXEL_RATIO = 2
/** The canvas leaves room for the selected badge's halo and the shadow. */
const ICON_CANVAS_CSS_PIXELS = 40
const BADGE_RADIUS_CSS_PIXELS = 12
const SELECTED_BADGE_RADIUS_CSS_PIXELS = 14
const BADGE_BORDER_CSS_PIXELS = 2
const KIND_ICON_CSS_PIXELS = 14
const CLOCK_PIP_RADIUS_CSS_PIXELS = 6
const CLOCK_ICON_CSS_PIXELS = 9
/** Lucide draws on a 24-unit grid. */
const LUCIDE_GRID_UNITS = 24
const LUCIDE_STROKE_WIDTH = 2.25
const HOVERED_ICON_SCALE = 1.12

const FALLBACK_MARKER_COLOR = '#00768a'
const FALLBACK_MARKER_HALO = '#fcfcfc'
const FALLBACK_MARKER_SHADOW = '#00000047'
const FALLBACK_CLOCK_COLOR = '#404040'
const FALLBACK_STALE_OPACITY = 0.55
const FALLBACK_EXTENT_OPACITY = 0.08
const FALLBACK_EXTENT_RING_OPACITY = 0.8

/** How a badge is drawn: plain, selected (solid) or made on another image (with a clock). */
type MarkerVariant = 'default' | 'selected' | 'stale'
const markerVariants: readonly MarkerVariant[] = ['default', 'selected', 'stale']

export interface AnnotationMapFeatures {
  markers: GeoJSON.FeatureCollection<GeoJSON.Point>
  extents: GeoJSON.FeatureCollection<GeoJSON.Polygon>
}

export interface AnnotationLayersHandle {
  setFeatures(features: AnnotationMapFeatures): void
  /** Stops listening for colour-scheme changes, clicks and hovers. */
  detach(): void
}

export function markerIconId(kind: AnnotationKind, variant: MarkerVariant): string {
  return `atlas-annotation-${kind}-${variant}`
}

/**
 * Map features for the notes. `imageOnScreenSceneId` decides which are stale. The selected
 * note is drawn solid and on top; the hovered one slightly larger. Only those two show
 * their "roughly how big?" ring.
 */
export function buildAnnotationMapFeatures(
  annotations: readonly Annotation[],
  imageOnScreenSceneId: string | null,
  selectedAnnotationId: string | null,
  hoveredAnnotationId: string | null,
): AnnotationMapFeatures {
  const markers: GeoJSON.Feature<GeoJSON.Point>[] = []
  const extents: GeoJSON.Feature<GeoJSON.Polygon>[] = []
  for (const annotation of annotations) {
    const isStale = isAnnotationStale(annotation, imageOnScreenSceneId)
    const isSelected = annotation.id === selectedAnnotationId
    const isHovered = annotation.id === hoveredAnnotationId
    const variant: MarkerVariant = isSelected ? 'selected' : isStale ? 'stale' : 'default'
    markers.push({
      type: 'Feature',
      properties: {
        annotationId: annotation.id,
        iconId: markerIconId(annotation.kind, variant),
        isStale,
        isSelected,
        isHovered,
      },
      geometry: { type: 'Point', coordinates: [...annotation.target.point] },
    })
    const diameterMeters = roughSizeDiameterMeters[annotation.target.roughSize]
    if (diameterMeters > 0 && (isSelected || isHovered)) {
      extents.push({
        type: 'Feature',
        properties: { annotationId: annotation.id, kind: annotation.kind, isStale },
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

function tokenHex(tokenName: string, fallback: string): string {
  return oklchToHex(readToken(tokenName)) ?? fallback
}

function kindColorHex(kind: AnnotationKind): string {
  return tokenHex(annotationKindColorVars[kind], FALLBACK_MARKER_COLOR)
}

/** A colour paint value MapLibre accepts; its expression type isn't exported, so derive it. */
type ColorPaintValue = Parameters<typeof MaplibreMap.prototype.setPaintProperty<'fill-color'>>[2]

/** Data-driven paint value: the colour of the feature's own kind. */
function kindColorMatch(): ColorPaintValue {
  const [firstKind, ...otherKinds] = annotationKinds
  return [
    'match',
    ['get', 'kind'],
    firstKind,
    kindColorHex(firstKind),
    ...otherKinds.flatMap((kind) => [kind, kindColorHex(kind)]),
    kindColorHex(firstKind),
  ]
}

/** Strokes a lucide icon's elements, centred at (centreX, centreY) and `sizePixels` wide. */
function strokeLucideIcon(
  context: CanvasRenderingContext2D,
  iconElements: readonly Element[],
  centreX: number,
  centreY: number,
  sizePixels: number,
  color: string,
): void {
  const scale = sizePixels / LUCIDE_GRID_UNITS
  context.save()
  context.translate(centreX - sizePixels / 2, centreY - sizePixels / 2)
  context.scale(scale, scale)
  context.strokeStyle = color
  context.lineWidth = LUCIDE_STROKE_WIDTH
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const element of iconElements) {
    if (element.tagName === 'path') {
      context.stroke(new Path2D(element.getAttribute('d') ?? ''))
    } else if (element.tagName === 'circle') {
      context.beginPath()
      context.arc(
        Number(element.getAttribute('cx')),
        Number(element.getAttribute('cy')),
        Number(element.getAttribute('r')),
        0,
        Math.PI * 2,
      )
      context.stroke()
    }
  }
  context.restore()
}

/** One kind's badge in one variant, coloured from the tokens. */
function drawMarkerBadge(kind: AnnotationKind, variant: MarkerVariant): ImageData | null {
  const ratio = ICON_PIXEL_RATIO
  const size = ICON_CANVAS_CSS_PIXELS * ratio
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return null
  context.canvas.width = size
  context.canvas.height = size
  const centre = size / 2
  const kindColor = kindColorHex(kind)
  const haloColor = tokenHex('--annotation-marker-halo', FALLBACK_MARKER_HALO)
  const isSelected = variant === 'selected'
  const radius = (isSelected ? SELECTED_BADGE_RADIUS_CSS_PIXELS : BADGE_RADIUS_CSS_PIXELS) * ratio

  // Body with a soft shadow, so the badge lifts off both imagery and the pale basemap.
  context.save()
  context.shadowColor = tokenHex('--annotation-marker-shadow', FALLBACK_MARKER_SHADOW)
  context.shadowBlur = 4 * ratio
  context.shadowOffsetY = 1 * ratio
  context.beginPath()
  context.arc(centre, centre, radius, 0, Math.PI * 2)
  context.fillStyle = isSelected ? kindColor : haloColor
  context.fill()
  context.restore()

  // Selected: a halo ring outside the solid body. Otherwise: a ring in the kind's hue.
  context.beginPath()
  context.arc(centre, centre, radius, 0, Math.PI * 2)
  context.lineWidth = (isSelected ? 3 : BADGE_BORDER_CSS_PIXELS) * ratio
  context.strokeStyle = isSelected ? haloColor : kindColor
  context.stroke()

  strokeLucideIcon(
    context,
    readIconElements(annotationKindIcons[kind]),
    centre,
    centre,
    KIND_ICON_CSS_PIXELS * ratio,
    isSelected ? haloColor : kindColor,
  )

  if (variant === 'stale') {
    const pipCentre = centre + radius * 0.75
    const pipRadius = CLOCK_PIP_RADIUS_CSS_PIXELS * ratio
    const clockColor = tokenHex('--foreground', FALLBACK_CLOCK_COLOR)
    context.beginPath()
    context.arc(pipCentre, pipCentre, pipRadius, 0, Math.PI * 2)
    context.fillStyle = haloColor
    context.fill()
    context.lineWidth = 1 * ratio
    context.strokeStyle = clockColor
    context.stroke()
    strokeLucideIcon(
      context,
      readIconElements(Clock3Icon),
      pipCentre,
      pipCentre,
      CLOCK_ICON_CSS_PIXELS * ratio,
      clockColor,
    )
  }
  return context.getImageData(0, 0, size, size)
}

function readNumberToken(name: string, fallback: number): number {
  const value = Number.parseFloat(readToken(name))
  return Number.isFinite(value) ? value : fallback
}

function applyAnnotationColors(map: MaplibreMap): void {
  for (const kind of annotationKinds) {
    for (const variant of markerVariants) {
      const badge = drawMarkerBadge(kind, variant)
      if (!badge) continue
      const imageId = markerIconId(kind, variant)
      if (map.hasImage(imageId)) {
        map.removeImage(imageId)
      }
      map.addImage(imageId, badge, { pixelRatio: ICON_PIXEL_RATIO })
    }
  }
  const staleOpacity = readNumberToken('--grammar-stale-opacity', FALLBACK_STALE_OPACITY)
  const extentOpacity = readNumberToken('--annotation-extent-opacity', FALLBACK_EXTENT_OPACITY)
  const ringOpacity = readNumberToken(
    '--annotation-extent-ring-opacity',
    FALLBACK_EXTENT_RING_OPACITY,
  )
  const ringDash = parseDashArray(readToken('--annotation-extent-ring-dash')) ?? [4, 3]
  const kindColors = kindColorMatch()

  map.setPaintProperty(ANNOTATION_EXTENT_LAYER_ID, 'fill-color', kindColors)
  map.setPaintProperty(ANNOTATION_EXTENT_LAYER_ID, 'fill-opacity', [
    'case',
    ['get', 'isStale'],
    extentOpacity * staleOpacity,
    extentOpacity,
  ])
  map.setPaintProperty(ANNOTATION_EXTENT_RING_LAYER_ID, 'line-color', kindColors)
  map.setPaintProperty(ANNOTATION_EXTENT_RING_LAYER_ID, 'line-width', 1.5)
  map.setPaintProperty(ANNOTATION_EXTENT_RING_LAYER_ID, 'line-dasharray', ringDash)
  map.setPaintProperty(ANNOTATION_EXTENT_RING_LAYER_ID, 'line-opacity', [
    'case',
    ['get', 'isStale'],
    ringOpacity * staleOpacity,
    ringOpacity,
  ])
  map.setPaintProperty(ANNOTATION_MARKER_LAYER_ID, 'icon-opacity', [
    'case',
    ['get', 'isStale'],
    staleOpacity,
    1,
  ])
}

/** Reads a marker feature's note id from a MapLibre layer event. */
function annotationIdFromEvent(event: {
  features?: Array<{ properties: unknown }>
}): string | null {
  const properties = event.features?.[0]?.properties
  return properties &&
    typeof properties === 'object' &&
    'annotationId' in properties &&
    typeof properties.annotationId === 'string'
    ? properties.annotationId
    : null
}

/**
 * Adds the note layers on top of the map and keeps their colours in sync with the theme.
 * `onSelect` receives a clicked marker's note id; `onHover` the hovered one, or null.
 */
export function addAnnotationLayers(
  map: MaplibreMap,
  {
    onSelect,
    onHover,
  }: { onSelect: (annotationId: string) => void; onHover: (annotationId: string | null) => void },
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
    id: ANNOTATION_EXTENT_RING_LAYER_ID,
    type: 'line',
    source: ANNOTATION_EXTENT_SOURCE_ID,
  })
  map.addLayer({
    id: ANNOTATION_MARKER_LAYER_ID,
    type: 'symbol',
    source: ANNOTATION_MARKER_SOURCE_ID,
    layout: {
      'icon-image': ['get', 'iconId'],
      'icon-size': ['case', ['get', 'isHovered'], HOVERED_ICON_SCALE, 1],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // Selected on top, then hovered, then the rest.
      'symbol-sort-key': ['case', ['get', 'isSelected'], 2, ['get', 'isHovered'], 1, 0],
    },
  })
  applyAnnotationColors(map)

  const handleColorSchemeChange = () => applyAnnotationColors(map)
  window.addEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)

  let hoveredAnnotationId: string | null = null
  const handleMarkerClick = (event: { features?: Array<{ properties: unknown }> }) => {
    const annotationId = annotationIdFromEvent(event)
    if (annotationId) onSelect(annotationId)
  }
  const handleMarkerHover = (event: { features?: Array<{ properties: unknown }> }) => {
    map.getCanvas().style.cursor = 'pointer'
    const annotationId = annotationIdFromEvent(event)
    // Report changes only: mousemove fires on every pixel.
    if (annotationId !== hoveredAnnotationId) {
      hoveredAnnotationId = annotationId
      onHover(annotationId)
    }
  }
  const handleMarkerLeave = () => {
    map.getCanvas().style.cursor = ''
    hoveredAnnotationId = null
    onHover(null)
  }
  map.on('click', ANNOTATION_MARKER_LAYER_ID, handleMarkerClick)
  map.on('mousemove', ANNOTATION_MARKER_LAYER_ID, handleMarkerHover)
  map.on('mouseleave', ANNOTATION_MARKER_LAYER_ID, handleMarkerLeave)

  return {
    setFeatures: ({ markers, extents }) => {
      map.getSource<GeoJSONSource>(ANNOTATION_MARKER_SOURCE_ID)?.setData(markers)
      map.getSource<GeoJSONSource>(ANNOTATION_EXTENT_SOURCE_ID)?.setData(extents)
    },
    detach: () => {
      window.removeEventListener(COLOR_SCHEME_CHANGE_EVENT, handleColorSchemeChange)
      map.off('click', ANNOTATION_MARKER_LAYER_ID, handleMarkerClick)
      map.off('mousemove', ANNOTATION_MARKER_LAYER_ID, handleMarkerHover)
      map.off('mouseleave', ANNOTATION_MARKER_LAYER_ID, handleMarkerLeave)
    },
  }
}
