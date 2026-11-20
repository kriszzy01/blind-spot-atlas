import 'maplibre-gl/dist/maplibre-gl.css'
import type { Layer } from '@deck.gl/core'
import type { MapboxOverlay } from '@deck.gl/mapbox'
import {
  AttributionControl,
  Map as MaplibreMap,
  type MapMouseEvent,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
} from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react'
import { DEMO_BBOX } from '@/app/config'
import { AnnotationHoverTooltip } from '@/features/annotations/AnnotationHoverTooltip'
import { AnnotationPopup, type PopupAnchor } from '@/features/annotations/AnnotationPopup'
import { isInStudyArea } from '@/features/annotations/annotation-draft'
import {
  type AnnotationLayersHandle,
  type AnnotationMapFeatures,
  addAnnotationLayers,
} from '@/features/annotations/annotation-map-layers'
import type { Annotation } from '@/features/annotations/annotation-schema'
import type { NoteStart } from '@/features/annotations/annotation-ui-store'
import { MapNoteContextMenu } from '@/features/annotations/MapNoteContextMenu'
import { NotePlacementOverlay } from '@/features/annotations/NotePlacementOverlay'
import {
  type AirQualityLayersHandle,
  addAirQualityLayers,
} from '@/features/layers/air-quality-map-layers'
import { addGbifLayers, type GbifLayersHandle } from '@/features/layers/gbif-map-layers'
import {
  gbifWindowFor,
  squareAt,
  squareCentre,
  squareIndexOf,
} from '@/features/layers/gbif-records'
import { cellBounds, type GbifManifest } from '@/features/layers/gbif-records-schema'
import type { StationsImage } from '@/features/layers/openaq-stations'
import type { AirQualityManifest } from '@/features/layers/openaq-stations-schema'
import type { PixelGrid } from '@/features/layers/pixel-grid-schema'
import { RecordSquarePopup } from '@/features/layers/RecordSquarePopup'
import { RecordSquareTooltip } from '@/features/layers/RecordSquareTooltip'
import { StationHoverTooltip } from '@/features/layers/StationHoverTooltip'
import { StationPopup } from '@/features/layers/StationPopup'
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
  OUT_OF_RANGE_LAYER_ID,
} from '@/features/map/map-chrome'
import type { FitPadding } from '@/features/map/map-fit-padding'
import type { CloudMask } from '@/features/uncertainty/cloud-mask-schema'
import { circleRing } from '@/lib/geo'

// MapLibre v6 inside a bundler needs the worker URL set once, before any map is created.
setWorkerUrl(maplibreWorkerUrl)

/** Keyless OpenFreeMap style. Positron is muted, so data layers stand out. */
const BASEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

/** Opening a note zooms in at least this far, so its marker and ring are clear. */
const NOTE_FOCUS_MIN_ZOOM = 14
const NOTE_FOCUS_DURATION_MS = 600
/** "Zoom to square" stops here: a 100 m square is then about 70 px, with its neighbours. */
const SQUARE_FOCUS_MAX_ZOOM = 16

const CANVAS_LABEL =
  'Basemap of Tempelhofer Feld, Berlin. Arrow keys pan, plus and minus keys zoom.'

interface MapViewProps {
  /** Camera to open at. When undefined, the map fits the demo area. Read once on mount. */
  initialCamera: MapCamera | undefined
  /** Called after every pan or zoom ends. */
  onCameraChange: (camera: MapCamera) => void
  /**
   * Room kept clear when first framing the study area (no camera in the URL), so map
   * controls and the phone sheet don't cover it. Read once on mount.
   */
  initialFitPadding: FitPadding
  /** The credit for the imagery on screen (e.g. the Copernicus notice); null when none. */
  dataAttribution: string | null
  /** deck.gl data layers, drawn beneath the basemap labels. Memoise to avoid needless updates. */
  deckLayers: readonly Layer[]
  /** The real pixel edges to draw (past finest detail, Sentinel-2 only); null hides them. */
  pixelGrid: PixelGrid | null
  /** Where the scene on screen doesn't show the ground (null: none to draw). */
  cloudMask: CloudMask | null
  /** The Blind spots view: imagery dimmed and everything outside the study area hatched. */
  isBlindSpotsView: boolean
  /** Air-quality stations and their assumed reach to draw; null hides them. */
  airQualityManifest: AirQualityManifest | null
  /** The image the stations describe (the scene chosen on the timeline, or its Landsat pair). */
  airQualityImage: StationsImage
  /** GBIF records to draw, for the window around that same image; null hides them. */
  gbifManifest: GbifManifest | null
  /** The records square drawn outlined (selected), and the one whose card is open; or null. */
  selectedSquareIndex: number | null
  popupSquareIndex: number | null
  /** A request from the panel's busiest-squares list to move the map to a square. */
  squareFocusRequest: { squareIndex: number; nonce: number } | null
  /** Called with a square's index when it is clicked. */
  onSquareSelect: (squareIndex: number) => void
  onSquarePopupClose: () => void
  /** Hands the card's square to the panel's data card. */
  onSquareMoreInPanel: () => void
  /** The station drawn with a strong ring (selected), and the one whose card is open; or null. */
  selectedStationId: number | null
  popupStationId: number | null
  /** Called with a station's location id when its diamond is clicked. */
  onStationSelect: (locationId: number) => void
  onStationPopupClose: () => void
  /** Hands the card's station to the panel's data card. */
  onStationMoreInPanel: () => void
  /** Notes to draw: markers plus their "roughly how big?" circles. */
  annotationFeatures: AnnotationMapFeatures
  /** Called with a note's id when its marker is clicked. */
  onAnnotationSelect: (annotationId: string) => void
  /** Called with the hovered marker's note id, or null when the pointer leaves it. */
  onAnnotationHover: (annotationId: string | null) => void
  /** The note whose marker is hovered (for its tooltip), and whether it is stale; or null. */
  hoveredAnnotation: { annotation: Annotation; isStale: boolean } | null
  /** A request to fly to a note's stored view; a new nonce flies again. */
  focusTarget: { camera: MapCamera; nonce: number } | null
  /** The note whose popup is anchored to its marker, and whether it is stale; or null. */
  popupAnnotation: { annotation: Annotation; isStale: boolean } | null
  onPopupClose: () => void
  /** Flies the map to the popup note's stored view. */
  onPopupLocate: () => void
  /** Hands the popup note to the panel list. */
  onPopupMoreInPanel: () => void
  /** Choosing where a new note goes: shows the crosshair, and a map click picks the spot. */
  isPlacingNote: boolean
  /**
   * A spot for a new note was chosen (crosshair, map click or the right-click menu);
   * `startsAs` says which menu item it came from ("Flag a blind spot here", "Propose an
   * observation here").
   */
  onNotePointChosen: (point: readonly [number, number], startsAs?: NoteStart) => void
  onNotePlacementCancel: () => void
  /** Overlays drawn over the map, such as a loading state. Hidden if the map itself fails. */
  children?: ReactNode
}

interface DeckOverlayState {
  deckOverlay: MapboxOverlay
  /** Chrome layers are added first; deck.gl inserts its layers before this anchor, staying beneath them. */
  anchorLayerId: string | undefined
}

/** MapLibre's own width for collapsing the attribution to its button. */
const COMPACT_ATTRIBUTION_MAX_WIDTH_PX = 640

/**
 * On narrow maps, start the attribution collapsed to its info button (it opens on tap).
 * MapLibre shows it expanded until the first map move, but on a narrow map it wraps onto two
 * lines under the place label from the start. Wider maps keep it expanded.
 */
function collapseAttributionOnNarrowMap(map: MaplibreMap): void {
  if (map.getCanvasContainer().offsetWidth > COMPACT_ATTRIBUTION_MAX_WIDTH_PX) return
  map
    .getContainer()
    .querySelector('.maplibregl-ctrl-attrib')
    ?.classList.remove('maplibregl-compact-show')
}

/** MapLibre basemap framed on the demo area, with a lazily loaded deck.gl overlay. */
export function MapView({
  initialCamera,
  onCameraChange,
  initialFitPadding,
  dataAttribution,
  deckLayers,
  pixelGrid,
  cloudMask,
  isBlindSpotsView,
  airQualityManifest,
  airQualityImage,
  gbifManifest,
  selectedSquareIndex,
  popupSquareIndex,
  squareFocusRequest,
  onSquareSelect,
  onSquarePopupClose,
  onSquareMoreInPanel,
  selectedStationId,
  popupStationId,
  onStationSelect,
  onStationPopupClose,
  onStationMoreInPanel,
  annotationFeatures,
  onAnnotationSelect,
  onAnnotationHover,
  hoveredAnnotation,
  focusTarget,
  isPlacingNote,
  onNotePointChosen,
  onNotePlacementCancel,
  popupAnnotation,
  onPopupClose,
  onPopupLocate,
  onPopupMoreInPanel,
  children,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const initialCameraRef = useRef(initialCamera)
  const initialFitPaddingRef = useRef(initialFitPadding)
  const dataAttributionRef = useRef(dataAttribution)
  const attributionControlRef = useRef<AttributionControl | null>(null)
  const [mapErrorMessage, setMapErrorMessage] = useState<string | null>(null)
  const [deckOverlayState, setDeckOverlayState] = useState<DeckOverlayState | null>(null)
  const mapChromeRef = useRef<MapChromeHandle | null>(null)
  const pixelGridRef = useRef(pixelGrid)
  const cloudMaskRef = useRef(cloudMask)
  const isBlindSpotsViewRef = useRef(isBlindSpotsView)
  const mapRef = useRef<MaplibreMap | null>(null)
  const annotationLayersRef = useRef<AnnotationLayersHandle | null>(null)
  const annotationFeaturesRef = useRef(annotationFeatures)
  const airQualityLayersRef = useRef<AirQualityLayersHandle | null>(null)
  const airQualityManifestRef = useRef(airQualityManifest)
  const airQualitySceneIdRef = useRef(airQualityImage.sceneId)
  const gbifLayersRef = useRef<GbifLayersHandle | null>(null)
  const gbifManifestRef = useRef(gbifManifest)
  const [hoveredSquareIndex, setHoveredSquareIndex] = useState<number | null>(null)
  const selectedSquareIndexRef = useRef(selectedSquareIndex)
  const handleSquareSelect = useEffectEvent((squareIndex: number) => onSquareSelect(squareIndex))
  // Only the tooltip uses it, so it stays here rather than in the route (unlike notes).
  const [hoveredStationLocationId, setHoveredStationLocationId] = useState<number | null>(null)
  const selectedStationIdRef = useRef(selectedStationId)
  const handleStationSelect = useEffectEvent((locationId: number) => onStationSelect(locationId))

  const handleCameraChange = useEffectEvent((camera: MapCamera) => onCameraChange(camera))
  const handleAnnotationSelect = useEffectEvent((annotationId: string) =>
    onAnnotationSelect(annotationId),
  )
  const handleAnnotationHover = useEffectEvent((annotationId: string | null) =>
    onAnnotationHover(annotationId),
  )
  const mapCanvasRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    deckOverlayState?.deckOverlay.setProps({
      layers: placeBeneathLabels(deckLayers, deckOverlayState.anchorLayerId),
    })
  }, [deckOverlayState, deckLayers])

  useEffect(() => {
    // The ref lets the map's async load handler read the latest value; written here, not
    // during render.
    pixelGridRef.current = pixelGrid
    mapChromeRef.current?.setPixelGrid(pixelGrid)
  }, [pixelGrid])

  useEffect(() => {
    // Also read by the async load handler, which adds the chrome after the map is ready.
    cloudMaskRef.current = cloudMask
    mapChromeRef.current?.setCloudMask(cloudMask)
  }, [cloudMask])

  useEffect(() => {
    // The control's custom text is fixed when it's made, so a new credit means a new control.
    if (dataAttributionRef.current === dataAttribution) return
    dataAttributionRef.current = dataAttribution
    const map = mapRef.current
    const previousControl = attributionControlRef.current
    if (!map || !previousControl) return
    map.removeControl(previousControl)
    attributionControlRef.current = new AttributionControl({
      compact: true,
      customAttribution: dataAttribution ?? undefined,
    })
    map.addControl(attributionControlRef.current, 'bottom-right')
    collapseAttributionOnNarrowMap(map)
  }, [dataAttribution])

  useEffect(() => {
    // Also read by the async load handler, like the cloud mask.
    isBlindSpotsViewRef.current = isBlindSpotsView
    mapChromeRef.current?.setBlindSpotsView(isBlindSpotsView)
    airQualityLayersRef.current?.setBlindSpotsView(isBlindSpotsView)
    gbifLayersRef.current?.setBlindSpotsView(isBlindSpotsView)
  }, [isBlindSpotsView])

  useEffect(() => {
    // Also read by the load handler, like the notes.
    airQualityManifestRef.current = airQualityManifest
    airQualitySceneIdRef.current = airQualityImage.sceneId
    airQualityLayersRef.current?.setManifest(airQualityManifest, airQualityImage.sceneId)
  }, [airQualityManifest, airQualityImage.sceneId])

  useEffect(() => {
    // Also read by the load handler; the records follow the same image as the stations.
    gbifManifestRef.current = gbifManifest
    gbifLayersRef.current?.setManifest(gbifManifest, airQualityImage.sceneId)
  }, [gbifManifest, airQualityImage.sceneId])

  useEffect(() => {
    // Also read by the load handler, like the manifest.
    selectedStationIdRef.current = selectedStationId
    airQualityLayersRef.current?.setSelectedStation(selectedStationId)
  }, [selectedStationId])

  useEffect(() => {
    // Also read by the load handler, which adds the note layers once the style is ready.
    annotationFeaturesRef.current = annotationFeatures
    annotationLayersRef.current?.setFeatures(annotationFeatures)
  }, [annotationFeatures])

  useEffect(() => {
    const map = mapRef.current
    if (!focusTarget || !map) return
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({
      center: [focusTarget.camera.lng, focusTarget.camera.lat],
      zoom: Math.max(focusTarget.camera.zoom, NOTE_FOCUS_MIN_ZOOM),
      duration: prefersReducedMotion ? 0 : NOTE_FOCUS_DURATION_MS,
    })
  }, [focusTarget])

  // The popup closes when its marker is panned out of the map; the tooltip just hides.
  const popupAnchor = useMarkerAnchor(
    mapRef,
    mapContainerRef,
    popupAnnotation?.annotation.target.point,
    onPopupClose,
  )
  const hoverAnchor = useMarkerAnchor(
    mapRef,
    mapContainerRef,
    hoveredAnnotation?.annotation.target.point,
  )
  const hoveredStation =
    airQualityManifest?.stations.find(
      (station) => station.locationId === hoveredStationLocationId,
    ) ?? null
  const stationHoverAnchor = useMarkerAnchor(mapRef, mapContainerRef, hoveredStation?.position)
  const popupStation =
    airQualityManifest?.stations.find((station) => station.locationId === popupStationId) ?? null
  // Like a note's card, it closes when its diamond is panned out of the map.
  const stationPopupAnchor = useMarkerAnchor(
    mapRef,
    mapContainerRef,
    popupStation?.position,
    onStationPopupClose,
  )

  /**
   * Fits these bounds, clear of the controls and sheet, without motion if it's reduced, and no
   * closer than `maxZoom` (a lone 100 m square would otherwise fill the map).
   */
  const fitClearOfControls = (
    [west, south, east, north]: readonly [number, number, number, number],
    maxZoom?: number,
  ) => {
    const map = mapRef.current
    if (!map) return
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: initialFitPaddingRef.current,
        duration: prefersReducedMotion ? 0 : NOTE_FOCUS_DURATION_MS,
        maxZoom,
      },
    )
  }

  // "Zoom to reach": fit the station's assumed-reach ring.
  const handleZoomToReach = () => {
    if (!popupStation || !airQualityManifest) return
    const ring = circleRing(popupStation.position, airQualityManifest.assumedReachMeters)
    const longitudes = ring.map(([longitude]) => longitude)
    const latitudes = ring.map(([, latitude]) => latitude)
    fitClearOfControls([
      Math.min(...longitudes),
      Math.min(...latitudes),
      Math.max(...longitudes),
      Math.max(...latitudes),
    ])
  }

  // Wildlife squares: tooltip on hover, card on click, both hanging from the square's middle.
  const gbifWindow = gbifManifest ? gbifWindowFor(gbifManifest, airQualityImage.sceneId) : null
  const hoveredSquare =
    gbifManifest && gbifWindow && hoveredSquareIndex !== null
      ? squareAt(gbifWindow, gbifManifest, hoveredSquareIndex)
      : null
  const popupSquare =
    gbifManifest && gbifWindow && popupSquareIndex !== null
      ? squareAt(gbifWindow, gbifManifest, popupSquareIndex)
      : null
  const squareHoverAnchor = useMarkerAnchor(
    mapRef,
    mapContainerRef,
    gbifManifest && hoveredSquare ? squareCentre(gbifManifest, hoveredSquare) : undefined,
  )
  const squarePopupAnchor = useMarkerAnchor(
    mapRef,
    mapContainerRef,
    gbifManifest && popupSquare ? squareCentre(gbifManifest, popupSquare) : undefined,
    onSquarePopupClose,
  )
  const zoomToSquare = (squareIndex: number) => {
    const square =
      gbifManifest && gbifWindow ? squareAt(gbifWindow, gbifManifest, squareIndex) : null
    if (!gbifManifest || !square) return
    // Close enough to see the square and its neighbours, as the other squares give it context.
    fitClearOfControls(
      cellBounds(square.column, square.row, gbifManifest.studyArea, gbifManifest.cellMeters),
      SQUARE_FOCUS_MAX_ZOOM,
    )
  }
  // "Show on map" in the busiest-squares list: move to the square (its card is already open).
  const handleSquareFocusRequest = useEffectEvent((squareIndex: number) =>
    zoomToSquare(squareIndex),
  )
  useEffect(() => {
    if (squareFocusRequest) handleSquareFocusRequest(squareFocusRequest.squareIndex)
  }, [squareFocusRequest])

  useEffect(() => {
    // Also read by the load handler, like the stations' selection.
    selectedSquareIndexRef.current = selectedSquareIndex
    gbifLayersRef.current?.setSelectedSquare(selectedSquareIndex)
  }, [selectedSquareIndex])

  // While placing a note: track whether the crosshair (map centre) is in the study area,
  // and let a click on the map pick that spot directly.
  const [isCentreInStudyArea, setIsCentreInStudyArea] = useState(true)
  const handleNotePointChosen = useEffectEvent((point: readonly [number, number]) =>
    onNotePointChosen(point),
  )
  useEffect(() => {
    const map = mapRef.current
    if (!isPlacingNote || !map) return
    const updateCentre = () => {
      const centre = map.getCenter()
      setIsCentreInStudyArea(isInStudyArea([centre.lng, centre.lat]))
    }
    const handleMapClick = (event: MapMouseEvent) => {
      const clickedPoint = [event.lngLat.lng, event.lngLat.lat] as const
      if (isInStudyArea(clickedPoint)) handleNotePointChosen(clickedPoint)
    }
    updateCentre()
    map.on('move', updateCentre)
    map.on('click', handleMapClick)
    return () => {
      map.off('move', updateCentre)
      map.off('click', handleMapClick)
    }
  }, [isPlacingNote])

  const handlePlaceAtCentre = () => {
    const centre = mapRef.current?.getCenter()
    if (centre) onNotePointChosen([centre.lng, centre.lat])
  }

  const pointFromScreen = (clientX: number, clientY: number) => {
    const map = mapRef.current
    const container = mapContainerRef.current
    if (!map || !container) return null
    const containerRect = container.getBoundingClientRect()
    const lngLat = map.unproject([clientX - containerRect.left, clientY - containerRect.top])
    return [lngLat.lng, lngLat.lat] as const
  }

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
        // No rotation: north stays up (the compass is hidden), and right-click is free for
        // the note menu instead of right-drag rotating the map.
        dragRotate: false,
        pitchWithRotate: false,
        ...(startingCamera
          ? { center: [startingCamera.lng, startingCamera.lat], zoom: startingCamera.zoom }
          : {
              bounds: [demoWest, demoSouth, demoEast, demoNorth],
              // Inset the demo area so its CoverageEdge outline reads as a frame, clear of
              // the map controls and (on phones) the sheet.
              fitBoundsOptions: { padding: initialFitPaddingRef.current },
            }),
      })
    } catch {
      setMapErrorMessage('The map could not start. Your browser may not support WebGL.')
      return
    }

    mapRef.current = map
    mapCanvasRef.current = map.getCanvas()
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    let isUnmounted = false
    let hasLoaded = false

    map.addControl(new NavigationControl({ showCompass: false }), 'top-left')
    map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')
    attributionControlRef.current = new AttributionControl({
      compact: true,
      customAttribution: dataAttributionRef.current ?? undefined,
    })
    map.addControl(attributionControlRef.current, 'bottom-right')
    collapseAttributionOnNarrowMap(map)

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
      // Wildlife squares first, so the stations and notes draw over them.
      try {
        gbifLayersRef.current = addGbifLayers(map, {
          onHover: setHoveredSquareIndex,
          onSelect: handleSquareSelect,
        })
        gbifLayersRef.current.setManifest(gbifManifestRef.current, airQualitySceneIdRef.current)
        gbifLayersRef.current.setSelectedSquare(selectedSquareIndexRef.current)
        gbifLayersRef.current.setBlindSpotsView(isBlindSpotsViewRef.current)
      } catch {
        // The data card still states every count.
      }
      // Stations don't wait for deck.gl either; added before the notes, so notes draw over them.
      try {
        airQualityLayersRef.current = addAirQualityLayers(map, {
          onHover: setHoveredStationLocationId,
          onSelect: handleStationSelect,
        })
        airQualityLayersRef.current.setManifest(
          airQualityManifestRef.current,
          airQualitySceneIdRef.current,
        )
        airQualityLayersRef.current.setSelectedStation(selectedStationIdRef.current)
        airQualityLayersRef.current.setBlindSpotsView(isBlindSpotsViewRef.current)
      } catch {
        // The station list in the panel still names every station.
      }
      // Notes don't wait for deck.gl: they're added on top now, and stay on top because
      // the chrome and imagery insert themselves beneath the basemap labels.
      try {
        annotationLayersRef.current = addAnnotationLayers(map, {
          onSelect: handleAnnotationSelect,
          onHover: handleAnnotationHover,
        })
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
              mapChromeRef.current.setPixelGrid(pixelGridRef.current)
              mapChromeRef.current.setCloudMask(cloudMaskRef.current)
              mapChromeRef.current.setBlindSpotsView(isBlindSpotsViewRef.current)
              // Wildlife squares, reach rings and the ground-gap squares go under the out-of-range
              // veil (and above the dimming veil, so the study area stays clear). Wildlife first,
              // then air, so the rings draw over the squares; station diamonds stay on top.
              gbifLayersRef.current?.placeBeneath(OUT_OF_RANGE_LAYER_ID)
              airQualityLayersRef.current?.placeBeneath(OUT_OF_RANGE_LAYER_ID)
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
      gbifLayersRef.current?.detach()
      gbifLayersRef.current = null
      airQualityLayersRef.current?.detach()
      airQualityLayersRef.current = null
      mapRef.current = null
      mapCanvasRef.current = null
      setDeckOverlayState(null)
      map.remove()
    }
  }, [])

  return (
    <section aria-label="Map" className="relative h-full min-h-0 bg-muted">
      {/* MapLibre's unlayered CSS sets position: relative on the container, so position the
          wrapper (the right-click menu's trigger, absolutely positioned). */}
      <MapNoteContextMenu pointFromScreen={pointFromScreen} onAddNoteAt={onNotePointChosen}>
        <div ref={mapContainerRef} className="h-full w-full" />
      </MapNoteContextMenu>
      {mapErrorMessage ? null : children}
      {mapErrorMessage || !isPlacingNote ? null : (
        <NotePlacementOverlay
          isCentreInStudyArea={isCentreInStudyArea}
          onPlaceHere={handlePlaceAtCentre}
          onCancel={onNotePlacementCancel}
        />
      )}
      {mapErrorMessage || !popupAnnotation || !popupAnchor ? null : (
        // Effect events are for effects only, so the buttons get the props directly.
        <AnnotationPopup
          annotation={popupAnnotation.annotation}
          isStale={popupAnnotation.isStale}
          anchor={popupAnchor}
          finalFocus={mapCanvasRef}
          onClose={onPopupClose}
          onLocate={onPopupLocate}
          onMoreInPanel={onPopupMoreInPanel}
        />
      )}
      {mapErrorMessage ||
      !hoveredAnnotation ||
      !hoverAnchor ||
      hoveredAnnotation.annotation.id === popupAnnotation?.annotation.id ? null : (
        <AnnotationHoverTooltip
          annotation={hoveredAnnotation.annotation}
          isStale={hoveredAnnotation.isStale}
          anchor={hoverAnchor}
        />
      )}
      {mapErrorMessage || !popupStation || !stationPopupAnchor ? null : (
        <StationPopup
          station={popupStation}
          image={airQualityImage}
          anchor={stationPopupAnchor}
          finalFocus={mapCanvasRef}
          onClose={onStationPopupClose}
          onZoomToReach={handleZoomToReach}
          onMoreInPanel={onStationMoreInPanel}
        />
      )}
      {/* A note's tooltip wins when a note marker sits over a station; the open card hides its
          own station's tooltip, as a note's does. */}
      {mapErrorMessage ||
      hoveredAnnotation ||
      isPlacingNote ||
      !hoveredStation ||
      !stationHoverAnchor ||
      hoveredStation.locationId === popupStationId ? null : (
        <StationHoverTooltip
          station={hoveredStation}
          image={airQualityImage}
          anchor={stationHoverAnchor}
        />
      )}
      {mapErrorMessage ||
      !gbifManifest ||
      !gbifWindow ||
      !popupSquare ||
      !squarePopupAnchor ? null : (
        <RecordSquarePopup
          cell={popupSquare}
          window={gbifWindow}
          manifest={gbifManifest}
          anchor={squarePopupAnchor}
          finalFocus={mapCanvasRef}
          onClose={onSquarePopupClose}
          onZoomToSquare={() => zoomToSquare(squareIndexOf(gbifManifest, popupSquare))}
          onMoreInPanel={onSquareMoreInPanel}
        />
      )}
      {/* Notes and stations win the tooltip; the open card hides its own square's tooltip. */}
      {mapErrorMessage ||
      hoveredAnnotation ||
      hoveredStation ||
      isPlacingNote ||
      !gbifManifest ||
      !gbifWindow ||
      !hoveredSquare ||
      !squareHoverAnchor ||
      hoveredSquareIndex === popupSquareIndex ? null : (
        <RecordSquareTooltip
          cell={hoveredSquare}
          window={gbifWindow}
          manifest={gbifManifest}
          anchor={squareHoverAnchor}
        />
      )}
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

/**
 * Follows a map point on screen as a Base UI anchor for a popup or tooltip. A new anchor
 * object on every map move makes the floating card reposition. When the point leaves the
 * map the anchor clears and `onLeaveMap` (if given) is called.
 */
function useMarkerAnchor(
  mapRef: RefObject<MaplibreMap | null>,
  containerRef: RefObject<HTMLDivElement | null>,
  point: readonly [number, number] | undefined,
  onLeaveMap?: () => void,
): PopupAnchor | null {
  const [anchor, setAnchor] = useState<PopupAnchor | null>(null)
  const handleLeaveMap = useEffectEvent(() => onLeaveMap?.())
  const longitude = point?.[0]
  const latitude = point?.[1]

  useEffect(() => {
    const map = mapRef.current
    if (longitude === undefined || latitude === undefined || !map) {
      setAnchor(null)
      return
    }
    const updateAnchor = () => {
      const container = containerRef.current
      if (!container) return
      const containerRect = container.getBoundingClientRect()
      const markerPixel = map.project([longitude, latitude])
      const isInsideMap =
        markerPixel.x >= 0 &&
        markerPixel.y >= 0 &&
        markerPixel.x <= containerRect.width &&
        markerPixel.y <= containerRect.height
      if (!isInsideMap) {
        setAnchor(null)
        handleLeaveMap()
        return
      }
      const markerRect = DOMRect.fromRect({
        x: containerRect.left + markerPixel.x,
        y: containerRect.top + markerPixel.y,
        width: 0,
        height: 0,
      })
      setAnchor({ getBoundingClientRect: () => markerRect })
    }
    updateAnchor()
    map.on('move', updateAnchor)
    return () => {
      map.off('move', updateAnchor)
    }
  }, [mapRef, containerRef, longitude, latitude])

  return anchor
}
