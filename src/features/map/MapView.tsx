import 'maplibre-gl/dist/maplibre-gl.css'
import type { Layer } from '@deck.gl/core'
import type { MapboxOverlay } from '@deck.gl/mapbox'
import { Map as MaplibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { DEMO_BBOX } from '@/app/config'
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

// MapLibre v6 inside a bundler needs the worker URL set once, before any map is created.
setWorkerUrl(maplibreWorkerUrl)

/** Keyless OpenFreeMap style. Positron is muted, so data layers stand out. */
const BASEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

const CANVAS_LABEL =
  'Basemap of Tempelhofer Feld, Berlin. Arrow keys pan, plus and minus keys zoom.'

interface MapViewProps {
  /** Camera to open at. When undefined, the map fits the demo area. Read once on mount. */
  initialCamera: MapCamera | undefined
  /** Called after every pan or zoom ends. */
  onCameraChange: (camera: MapCamera) => void
  /** deck.gl data layers, drawn beneath the basemap labels. Memoise to avoid needless updates. */
  deckLayers: readonly Layer[]
  /** Overlays drawn over the map, such as a loading state. Hidden if the map itself fails. */
  children?: ReactNode
}

interface DeckOverlayState {
  deckOverlay: MapboxOverlay
  labelLayerId: string | undefined
}

/** MapLibre basemap framed on the demo area, with a lazily loaded deck.gl overlay. */
export function MapView({ initialCamera, onCameraChange, deckLayers, children }: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const initialCameraRef = useRef(initialCamera)
  const [mapErrorMessage, setMapErrorMessage] = useState<string | null>(null)
  const [deckOverlayState, setDeckOverlayState] = useState<DeckOverlayState | null>(null)

  const handleCameraChange = useEffectEvent((camera: MapCamera) => onCameraChange(camera))

  useEffect(() => {
    deckOverlayState?.deckOverlay.setProps({
      layers: placeBeneathLabels(deckLayers, deckOverlayState.labelLayerId),
    })
  }, [deckOverlayState, deckLayers])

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
        ...(startingCamera
          ? { center: [startingCamera.lng, startingCamera.lat], zoom: startingCamera.zoom }
          : { bounds: [demoWest, demoSouth, demoEast, demoNorth] }),
      })
    } catch {
      setMapErrorMessage('The map could not start. Your browser may not support WebGL.')
      return
    }

    let isUnmounted = false
    let hasLoaded = false

    map.addControl(new NavigationControl({ showCompass: false }), 'top-left')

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
      loadDeckOverlay(() => {
        if (!isUnmounted) {
          setMapErrorMessage('A data layer could not load. The basemap still works.')
        }
      })
        .then((deckOverlay) => {
          if (!isUnmounted) {
            attachDeckOverlay(map, deckOverlay)
            setDeckOverlayState({ deckOverlay, labelLayerId: findFirstLabelLayerId(map) })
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
      setDeckOverlayState(null)
      map.remove()
    }
  }, [])

  return (
    <section aria-label="Map" className="relative min-h-[50vh] bg-muted md:min-h-0">
      {/* MapLibre's unlayered CSS sets position: relative on the container, so position the wrapper. */}
      <div className="absolute inset-0">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>
      {mapErrorMessage ? null : children}
      {mapErrorMessage ? (
        <p
          role="alert"
          className="absolute inset-x-4 top-4 rounded-md border border-border bg-background p-3 text-sm text-foreground"
        >
          {mapErrorMessage}
        </p>
      ) : null}
    </section>
  )
}
