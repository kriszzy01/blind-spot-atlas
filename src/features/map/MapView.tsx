import 'maplibre-gl/dist/maplibre-gl.css'
import type { Layer } from '@deck.gl/core'
import type { MapboxOverlay } from '@deck.gl/mapbox'
import {
  AttributionControl,
  Map as MaplibreMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
} from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { DEMO_BBOX } from '@/app/config'
import {
  type AnnotationLayersHandle,
  type AnnotationMapFeatures,
  addAnnotationLayers,
} from '@/features/annotations/annotation-map-layers'
import {
  attachDeckOverlay,
  findFirstLabelLayerId,
  loadDeckOverlay,
  placeBeneathLabels,
} from '@/features/map/deck-overlay'
import {
  MAP_MAX_BOUNDS,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  type MapCamera,
} from '@/features/map/map-camera'
import {
  addMapChrome,
  CHROME_ANCHOR_LAYER_ID,
  type MapChromeHandle,
} from '@/features/map/map-chrome'
import type { CloudMask } from '@/features/uncertainty/cloud-mask-schema'

// MapLibre v6 inside a bundler needs the worker URL set once, before any map is created.
setWorkerUrl(maplibreWorkerUrl)

/** Keyless OpenFreeMap style. Positron is muted, so data layers stand out. */
const BASEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

/** Opening a note zooms in at least this far, so its marker and circle are clear. */
const NOTE_FOCUS_MIN_ZOOM = 15
const NOTE_FOCUS_DURATION_MS = 600

const CANVAS_LABEL =
  'Basemap of Tempelhofer Feld, Berlin. Arrow keys pan, plus and minus keys zoom.'

interface MapViewProps {
  /** Camera to open at. When undefined, the map fits the demo area. Read once on mount. */
  initialCamera: MapCamera | undefined
  /** Called after every pan or zoom ends. */
  onCameraChange: (camera: MapCamera) => void
  /** deck.gl data layers, drawn beneath the basemap labels. Memoise to avoid needless updates. */
  deckLayers: readonly Layer[]
  /** Shows the ResolutionGhost pixel grid over the demo area (past the sensor's finest detail). */
  showPixelGrid: boolean
  /** Where the scene on screen doesn't show the ground (null: none to draw). */
  cloudMask: CloudMask | null
  /** Notes to draw: markers plus their "roughly how big?" circles. */
  annotationFeatures: AnnotationMapFeatures
  /** Called with a note's id when its marker is clicked. */
  onAnnotationSelect: (annotationId: string) => void
  /** A point to move the map to (the opened note); a new object moves it again. */
  focusPoint: { lng: number; lat: number } | null
  /** Overlays drawn over the map, such as a loading state. Hidden if the map itself fails. */
  children?: ReactNode
}

interface DeckOverlayState {
  deckOverlay: MapboxOverlay
  /** Chrome layers are added first; deck.gl inserts its layers before this anchor, staying beneath them. */
  anchorLayerId: string | undefined
}

/** MapLibre basemap framed on the demo area, with a lazily loaded deck.gl overlay. */
export function MapView({
  initialCamera,
  onCameraChange,
  deckLayers,
  showPixelGrid,
  cloudMask,
  annotationFeatures,
  onAnnotationSelect,
  focusPoint,
  children,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const initialCameraRef = useRef(initialCamera)
  const [mapErrorMessage, setMapErrorMessage] = useState<string | null>(null)
  const [deckOverlayState, setDeckOverlayState] = useState<DeckOverlayState | null>(null)
  const mapChromeRef = useRef<MapChromeHandle | null>(null)
  const showPixelGridRef = useRef(showPixelGrid)
  const cloudMaskRef = useRef(cloudMask)
  const mapRef = useRef<MaplibreMap | null>(null)
  const annotationLayersRef = useRef<AnnotationLayersHandle | null>(null)
  const annotationFeaturesRef = useRef(annotationFeatures)

  const handleCameraChange = useEffectEvent((camera: MapCamera) => onCameraChange(camera))
  const handleAnnotationSelect = useEffectEvent((annotationId: string) =>
    onAnnotationSelect(annotationId),
  )

  useEffect(() => {
    deckOverlayState?.deckOverlay.setProps({
      layers: placeBeneathLabels(deckLayers, deckOverlayState.anchorLayerId),
    })
  }, [deckOverlayState, deckLayers])

  useEffect(() => {
    // The ref lets the map's async load handler read the latest value; written here, not
    // during render.
    showPixelGridRef.current = showPixelGrid
    mapChromeRef.current?.setGridVisible(showPixelGrid)
  }, [showPixelGrid])

  useEffect(() => {
    // Also read by the async load handler, which adds the chrome after the map is ready.
    cloudMaskRef.current = cloudMask
    mapChromeRef.current?.setCloudMask(cloudMask)
  }, [cloudMask])

  useEffect(() => {
    // Also read by the load handler, which adds the note layers once the style is ready.
    annotationFeaturesRef.current = annotationFeatures
    annotationLayersRef.current?.setFeatures(annotationFeatures)
  }, [annotationFeatures])

  useEffect(() => {
    const map = mapRef.current
    if (!focusPoint || !map) return
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({
      center: [focusPoint.lng, focusPoint.lat],
      zoom: Math.max(map.getZoom(), NOTE_FOCUS_MIN_ZOOM),
      duration: prefersReducedMotion ? 0 : NOTE_FOCUS_DURATION_MS,
    })
  }, [focusPoint])

  useEffect(() => {
    const mapContainer = mapContainerRef.current
    if (!mapContainer) {
      return
    }

    const startingCamera = initialCameraRef.current
    const [demoWest, demoSouth, demoEast, demoNorth] = DEMO_BBOX
    const [maxWest, maxSouth, maxEast, maxNorth] = MAP_MAX_BOUNDS

    let map: MaplibreMap
    try {
      map = new MaplibreMap({
        container: mapContainer,
        style: BASEMAP_STYLE_URL,
        maxBounds: [maxWest, maxSouth, maxEast, maxNorth],
        minZoom: MAP_MIN_ZOOM,
        maxZoom: MAP_MAX_ZOOM,
        locale: { 'Map.Title': CANVAS_LABEL },
        attributionControl: false,
        ...(startingCamera
          ? { center: [startingCamera.lng, startingCamera.lat], zoom: startingCamera.zoom }
          : {
              bounds: [demoWest, demoSouth, demoEast, demoNorth],
              // Inset the demo area so its CoverageEdge outline reads as a frame,
              // instead of landing exactly on the viewport edges.
              fitBoundsOptions: { padding: { top: 40, bottom: 40, left: 40, right: 40 } },
            }),
      })
    } catch {
      setMapErrorMessage('The map could not start. Your browser may not support WebGL.')
      return
    }

    mapRef.current = map
    let isUnmounted = false
    let hasLoaded = false

    map.addControl(new NavigationControl({ showCompass: false }), 'top-left')
    map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')

    const reportCamera = () => {
      const center = map.getCenter()
      handleCameraChange({ lng: center.lng, lat: center.lat, zoom: map.getZoom() })
    }
    map.on('moveend', reportCamera)

    // Errors before the first load mean the basemap style failed; later ones are single tiles.
    map.on('error', () => {
      if (!hasLoaded) {
        setMapErrorMessage('The basemap could not load. Check your connection and reload.')
      }
    })

    map.once('load', () => {
      hasLoaded = true
      // The initial fit to the demo area fires no moveend, so report the starting camera too.
      reportCamera()
      // Notes don't wait for deck.gl: they're added on top now, and stay on top because
      // the chrome and imagery insert themselves beneath the basemap labels.
      try {
        annotationLayersRef.current = addAnnotationLayers(map, handleAnnotationSelect)
        annotationLayersRef.current.setFeatures(annotationFeaturesRef.current)
      } catch {
        // The list in the panel still shows every note.
      }
      loadDeckOverlay(() => {
        if (!isUnmounted) {
          setMapErrorMessage('A data layer could not load. The basemap still works.')
        }
      })
        .then((deckOverlay) => {
          if (!isUnmounted) {
            attachDeckOverlay(map, deckOverlay)
            // Chrome first: deck.gl's layers anchor beneath the coverage outline, so the
            // pixel grid and outline always draw above imagery and below the basemap labels.
            let anchorLayerId: string | undefined
            try {
              mapChromeRef.current = addMapChrome(map)
              mapChromeRef.current.setGridVisible(showPixelGridRef.current)
              mapChromeRef.current.setCloudMask(cloudMaskRef.current)
              anchorLayerId = CHROME_ANCHOR_LAYER_ID
            } catch {
              anchorLayerId = findFirstLabelLayerId(map)
            }
            setDeckOverlayState({ deckOverlay, anchorLayerId })
          }
        })
        .catch(() => {
          if (!isUnmounted) {
            setMapErrorMessage('Data layers could not load. The basemap still works.')
          }
        })
    })

    return () => {
      isUnmounted = true
      mapChromeRef.current?.detach()
      mapChromeRef.current = null
      annotationLayersRef.current?.detach()
      annotationLayersRef.current = null
      mapRef.current = null
      setDeckOverlayState(null)
      map.remove()
    }
  }, [])

  return (
    <section aria-label="Map" className="relative h-full min-h-0 bg-muted">
      {/* MapLibre's unlayered CSS sets position: relative on the container, so position the wrapper. */}
      <div className="absolute inset-0">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>
      {mapErrorMessage ? null : children}
      {mapErrorMessage ? (
        <p
          role="alert"
          className="absolute inset-x-4 top-4 z-10 rounded-md border border-border bg-background p-3 text-sm text-foreground"
        >
          {mapErrorMessage}
        </p>
      ) : null}
    </section>
  )
}
