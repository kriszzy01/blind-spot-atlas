import { createFileRoute } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PanelTabs } from '@/app/shell/PanelTabs'
import { type PanelTab, panelSearchSchema } from '@/app/shell/panel-tab'
import { SidePanel } from '@/app/shell/SidePanel'
import { useSheetStore } from '@/app/shell/sheet-store'
import { Button } from '@/design-system/components/ui/button'
import { AddNoteForm } from '@/features/annotations/AddNoteForm'
import { AddNoteMapButton } from '@/features/annotations/AddNoteMapButton'
import { AnnotationList } from '@/features/annotations/AnnotationList'
import {
  buildAnnotationFromForm,
  type NoteFormValues,
} from '@/features/annotations/annotation-draft'
import { isAnnotationStale } from '@/features/annotations/annotation-format'
import { buildAnnotationMapFeatures } from '@/features/annotations/annotation-map-layers'
import { annotationStore, useAnnotations } from '@/features/annotations/annotation-store'
import { type NoteStart, useAnnotationUiStore } from '@/features/annotations/annotation-ui-store'
import { DownloadNotesButton } from '@/features/annotations/DownloadNotesButton'
import { AirQualityControls } from '@/features/layers/AirQualityControls'
import { copernicusModifiedNotice, usgsImageCredit } from '@/features/layers/data-card-sources'
import { GbifControls } from '@/features/layers/GbifControls'
import {
  gbifCredit,
  gbifWindowFor,
  squaresWithRecordsPercent,
  useGbifManifest,
} from '@/features/layers/gbif-records'
import { ImageryControls } from '@/features/layers/ImageryControls'
import { ImagerySourceControl } from '@/features/layers/ImagerySourceControl'
import { LayerGroup } from '@/features/layers/LayerGroup'
import { findLandsatPartner, landsatManifest } from '@/features/layers/landsat-manifest'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { MethodLink } from '@/features/layers/MethodLink'
import {
  airQualityCredit,
  airQualityManifest,
  formatMeters,
  reachedPercentOn,
  stationReadingOn,
} from '@/features/layers/openaq-stations'
import { usePixelGrid } from '@/features/layers/pixel-grid'
import { signBlobUrl, usePlanetaryComputerToken } from '@/features/layers/planetary-computer-token'
import { formatPlatform, formatSceneDate } from '@/features/layers/scene-format'
import {
  findSentinel2Scene,
  type ImagerySource,
  layerSearchSchema,
  sceneManifest,
} from '@/features/layers/scene-manifest'
import {
  isSensorPixelVisiblyEnlarged,
  LANDSAT_PIXEL_METERS,
  SENTINEL2_PIXEL_METERS,
} from '@/features/layers/sensor-resolution'
import { type TrueColorSource, useTrueColorLayer } from '@/features/layers/true-color-layer'
import { MapLegend } from '@/features/map/MapLegend'
import { type LoadingMessage, MapLoadingOverlay } from '@/features/map/MapLoadingOverlay'
import { MapLocatorChip } from '@/features/map/MapLocatorChip'
import { MapView } from '@/features/map/MapView'
import {
  cameraFromSearch,
  type MapCamera,
  mapSearchSchema,
  roundCameraForUrl,
} from '@/features/map/map-camera'
import { initialFitPadding } from '@/features/map/map-fit-padding'
import { BlindSpotsToggle } from '@/features/uncertainty/BlindSpotsToggle'
import { useCloudMask } from '@/features/uncertainty/cloud-mask'
import {
  NO_DATA_GRAMMAR_CATEGORIES,
  UNCERTAIN_GRAMMAR_CATEGORIES,
} from '@/features/uncertainty/cloud-mask-schema'
import { isSmallScreen as isSmallScreenNow, useIsSmallScreen } from '@/lib/small-screen'

const mapRouteSearchSchema = mapSearchSchema
  .extend(layerSearchSchema.shape)
  .extend(panelSearchSchema.shape)

/** The app header's height (AppHeader's h-12): where the map starts on screen. */
const APP_HEADER_HEIGHT_PX = 48

const SLOW_IMAGERY_LOADING_MESSAGE: LoadingMessage = {
  title: 'Still loading…',
  detail: 'Full-resolution tiles are large and can be slow on some connections.',
}

export const Route = createFileRoute('/')({
  validateSearch: mapRouteSearchSchema,
  component: MapRoute,
})

function MapRoute() {
  const mapRouteSearch = Route.useSearch()
  const navigate = Route.useNavigate()

  const isImageryVisible = mapRouteSearch.sentinel2 !== false
  const activeScene = findSentinel2Scene(mapRouteSearch.scene)
  const landsatPartner = findLandsatPartner(activeScene.sceneId)
  const isLandsatChosen = mapRouteSearch.imagery === 'landsat' && landsatPartner !== null
  const imagerySource: ImagerySource = isLandsatChosen ? 'landsat' : 'sentinel2'
  const isBlindSpotsView = mapRouteSearch.blindSpots === true
  const isAirQualityShown = mapRouteSearch.airQuality === true
  const isGbifShown = mapRouteSearch.gbif === true

  // Fetched only while Landsat is on screen, so most visitors never contact Planetary Computer.
  const { token: landsatToken, hasFailed: hasLandsatTokenFailed } = usePlanetaryComputerToken(
    landsatManifest.tokenUrl,
    isImageryVisible && isLandsatChosen,
  )

  // What the map is showing, in one place: the legend, note and loading text all read it.
  const activeImagery =
    isLandsatChosen && landsatPartner
      ? {
          sensorName: 'Landsat',
          sourceName: 'USGS',
          pixelMeters: LANDSAT_PIXEL_METERS,
          acquiredAt: landsatPartner.scene.acquiredAt,
        }
      : {
          sensorName: 'Sentinel-2',
          sourceName: 'Copernicus',
          pixelMeters: SENTINEL2_PIXEL_METERS,
          acquiredAt: activeScene.acquiredAt,
        }

  // The image the air-quality stations describe: the one Now viewing describes (the scene on
  // the timeline, or its Landsat partner), even with imagery off. The wildlife records follow
  // it too. Kept as one object per image, so the data cards aren't rebuilt on every pan.
  const timelineImage =
    isLandsatChosen && landsatPartner
      ? { sceneId: landsatPartner.scene.sceneId, acquiredAt: landsatPartner.scene.acquiredAt }
      : { sceneId: activeScene.sceneId, acquiredAt: activeScene.acquiredAt }
  const stationsImage = useMemo(
    () => ({ sceneId: timelineImage.sceneId, acquiredAt: timelineImage.acquiredAt }),
    [timelineImage.sceneId, timelineImage.acquiredAt],
  )

  // Exactly the image on screen: the Sentinel-2 scene or its Landsat partner (null: none).
  const imageOnScreenSceneId = isImageryVisible
    ? isLandsatChosen && landsatPartner
      ? landsatPartner.scene.sceneId
      : activeScene.sceneId
    : null
  const cloudMask = useCloudMask(imageOnScreenSceneId)

  const annotations = useAnnotations()
  // The Blind spots view shows only flagged notes, on the map and in the list alike.
  const annotationsInView = useMemo(
    () =>
      isBlindSpotsView ? annotations.filter((annotation) => annotation.isBlindSpot) : annotations,
    [annotations, isBlindSpotsView],
  )
  const selectedAnnotationId = useAnnotationUiStore((state) => state.selectedAnnotationId)
  const toggleAnnotation = useAnnotationUiStore((state) => state.toggleAnnotation)
  const selectAnnotation = useAnnotationUiStore((state) => state.selectAnnotation)
  const popupAnnotationId = useAnnotationUiStore((state) => state.popupAnnotationId)
  const hoveredAnnotationId = useAnnotationUiStore((state) => state.hoveredAnnotationId)
  const setHoveredAnnotation = useAnnotationUiStore((state) => state.setHoveredAnnotation)
  const closePopup = useAnnotationUiStore((state) => state.closePopup)
  const requestLocate = useAnnotationUiStore((state) => state.requestLocate)
  const requestReveal = useAnnotationUiStore((state) => state.requestReveal)
  const revealRequest = useAnnotationUiStore((state) => state.revealRequest)
  const locateRequest = useAnnotationUiStore((state) => state.locateRequest)
  const setSheetSnap = useSheetStore((state) => state.setSnap)
  const selectedStationId = useLayerUiStore((state) => state.selectedStationId)
  const popupStationId = useLayerUiStore((state) => state.popupStationId)
  const openStationPopup = useLayerUiStore((state) => state.openStationPopup)
  const closeStationPopup = useLayerUiStore((state) => state.closeStationPopup)
  const revealStationInPanel = useLayerUiStore((state) => state.revealStationInPanel)
  const clearStationSelection = useLayerUiStore((state) => state.clearStationSelection)
  const selectedSquareIndex = useLayerUiStore((state) => state.selectedSquareIndex)
  const popupSquareIndex = useLayerUiStore((state) => state.popupSquareIndex)
  const squareFocusRequest = useLayerUiStore((state) => state.squareFocusRequest)
  const openSquarePopup = useLayerUiStore((state) => state.openSquarePopup)
  const showSquareOnMap = useLayerUiStore((state) => state.showSquareOnMap)
  const closeSquarePopup = useLayerUiStore((state) => state.closeSquarePopup)
  const revealSquareInPanel = useLayerUiStore((state) => state.revealSquareInPanel)
  const clearSquareSelection = useLayerUiStore((state) => state.clearSquareSelection)
  const activePanelTab: PanelTab = mapRouteSearch.panel ?? 'layers'
  const noteDraft = useAnnotationUiStore((state) => state.noteDraft)
  const startPlacingNote = useAnnotationUiStore((state) => state.startPlacingNote)
  const placeNoteAt = useAnnotationUiStore((state) => state.placeNoteAt)
  const cancelNoteDraft = useAnnotationUiStore((state) => state.cancelNoteDraft)
  // Said once after saving or deleting, e.g. when the browser refused to store the change.
  const [noteStatusMessage, setNoteStatusMessage] = useState<string | null>(null)
  const notePoint =
    noteDraft?.stage === 'editing' ? noteDraft.point : (noteDraft?.previousPoint ?? null)
  const isSmallScreen = useIsSmallScreen()
  // Read once: the first framing keeps the study area clear of the controls and the sheet.
  const [mapFitPadding] = useState(() =>
    initialFitPadding({
      isSmallScreen: isSmallScreenNow(),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      mapTop: APP_HEADER_HEIGHT_PX,
    }),
  )
  const annotationFeatures = useMemo(
    () =>
      buildAnnotationMapFeatures(
        annotationsInView,
        imageOnScreenSceneId,
        selectedAnnotationId,
        hoveredAnnotationId,
      ),
    [annotationsInView, imageOnScreenSceneId, selectedAnnotationId, hoveredAnnotationId],
  )
  // Flying to a note is its own gesture ("Show on map"), never a side effect of reading it.
  const popupAnnotation = useMemo(() => {
    const popupNote = annotations.find((annotation) => annotation.id === popupAnnotationId)
    return popupNote
      ? { annotation: popupNote, isStale: isAnnotationStale(popupNote, imageOnScreenSceneId) }
      : null
  }, [popupAnnotationId, annotations, imageOnScreenSceneId])
  const hoveredAnnotation = useMemo(() => {
    const hoveredNote = annotations.find((annotation) => annotation.id === hoveredAnnotationId)
    return hoveredNote
      ? { annotation: hoveredNote, isStale: isAnnotationStale(hoveredNote, imageOnScreenSceneId) }
      : null
  }, [hoveredAnnotationId, annotations, imageOnScreenSceneId])
  const maskGrammar = useMemo(() => {
    const categories = new Set(cloudMask?.features.map((feature) => feature.properties.category))
    return {
      hasNoData: NO_DATA_GRAMMAR_CATEGORIES.some((category) => categories.has(category)),
      hasLowConfidence: UNCERTAIN_GRAMMAR_CATEGORIES.some((category) => categories.has(category)),
    }
  }, [cloudMask])

  const currentCamera = cameraFromSearch(mapRouteSearch)
  // One check drives the hard-edged pixels, the legend entry and the panel note together.
  const arePixelsEnlarged =
    currentCamera !== undefined &&
    isSensorPixelVisiblyEnlarged(activeImagery.pixelMeters, currentCamera.zoom, currentCamera.lat)
  const areEnlargedPixelsShown = isImageryVisible && arePixelsEnlarged
  // The real pixel edges, Sentinel-2 only for now (Landsat's grid waits until after the LOI).
  const pixelGrid = usePixelGrid(areEnlargedPixelsShown && imagerySource === 'sentinel2')
  // Wildlife records load after the map paints; until then nothing GBIF is drawn or credited.
  const gbifManifestState = useGbifManifest()
  const gbifManifest = gbifManifestState.status === 'ready' ? gbifManifestState.manifest : null

  const trueColorSource = useMemo((): TrueColorSource | 'pending' | null => {
    if (!isImageryVisible) {
      return null
    }
    if (isLandsatChosen && landsatPartner) {
      if (landsatToken === null) {
        return hasLandsatTokenFailed ? null : 'pending'
      }
      const { scene } = landsatPartner
      return {
        // A refreshed token means new URLs, so it is part of the key.
        sourceKey: `landsat-${scene.sceneId}-${landsatToken.expiresAt}`,
        bandUrls: {
          red: signBlobUrl(scene.bandUrls.red, landsatToken),
          green: signBlobUrl(scene.bandUrls.green, landsatToken),
          blue: signBlobUrl(scene.bandUrls.blue, landsatToken),
        },
        reflectanceEncoding: scene.reflectanceEncoding,
      }
    }
    return {
      sourceKey: `sentinel2-${activeScene.sceneId}`,
      bandUrls: activeScene.bandUrls,
      reflectanceEncoding: activeScene.reflectanceEncoding,
    }
  }, [
    isImageryVisible,
    isLandsatChosen,
    landsatPartner,
    landsatToken,
    hasLandsatTokenFailed,
    activeScene,
  ])

  const {
    layers: deckLayers,
    isLoading,
    hasLoadFailed,
  } = useTrueColorLayer(trueColorSource, {
    resampling: arePixelsEnlarged ? 'nearest' : 'linear',
  })

  // The credits the data on screen requires, in the map's attribution beside the basemap's.
  const imageryCredit = !isImageryVisible
    ? null
    : isLandsatChosen && landsatPartner
      ? usgsImageCredit(formatPlatform(landsatPartner.scene.platform))
      : copernicusModifiedNotice(activeScene.acquiredAt)
  const dataAttribution =
    [
      imageryCredit,
      isGbifShown && gbifManifest ? gbifCredit(gbifManifest) : null,
      isAirQualityShown ? airQualityCredit(airQualityManifest) : null,
    ]
      .filter((credit) => credit !== null)
      .join(' | ') || null

  const loadFailureMessage =
    isLandsatChosen && hasLandsatTokenFailed && landsatToken === null
      ? 'Landsat could not load: its access token is unavailable. Reload to try again.'
      : hasLoadFailed
        ? `${activeImagery.sensorName} could not fully load. Reload the page to try again.`
        : null

  // View state changes use replace: panning and toggling should not fill the browser history.
  const handleCameraChange = (camera: MapCamera) => {
    navigate({
      search: (previousSearch) => ({ ...previousSearch, ...roundCameraForUrl(camera) }),
      replace: true,
      resetScroll: false,
    })
  }

  const handleImageryVisibilityChange = (isVisible: boolean) => {
    navigate({
      search: (previousSearch) => ({ ...previousSearch, sentinel2: isVisible ? undefined : false }),
      replace: true,
      resetScroll: false,
    })
  }

  const handleSceneChange = (sceneId: string) => {
    navigate({
      search: (previousSearch) => ({ ...previousSearch, scene: sceneId }),
      replace: true,
      resetScroll: false,
    })
  }

  const handleImagerySourceChange = (nextImagerySource: ImagerySource) => {
    navigate({
      search: (previousSearch) => ({
        ...previousSearch,
        imagery: nextImagerySource === 'landsat' ? 'landsat' : undefined,
      }),
      replace: true,
      resetScroll: false,
    })
  }

  // The open panel tab is in the URL, so a shared link opens the same tab.
  const setActivePanelTab = (tab: PanelTab) => {
    navigate({
      search: (previousSearch) => ({ ...previousSearch, panel: tab === 'notes' ? tab : undefined }),
      replace: true,
      resetScroll: false,
    })
  }

  // The map button and the Layers switch both drive this one URL param.
  const handleBlindSpotsViewChange = (isOn: boolean) => {
    // A popup or tooltip may belong to a note the view is about to hide.
    closePopup()
    setHoveredAnnotation(null)
    navigate({
      search: (previousSearch) => ({ ...previousSearch, blindSpots: isOn ? true : undefined }),
      replace: true,
      resetScroll: false,
    })
  }

  // The Blind spots view's ground gaps, counted on the same squares the map draws.
  const groundGaps = useMemo(() => {
    if (!isBlindSpotsView || (!isAirQualityShown && !isGbifShown)) return null
    const isGbifReady = isGbifShown && gbifManifest !== null
    return {
      airNotMeasuredPercent: isAirQualityShown
        ? 100 - reachedPercentOn(airQualityManifest, stationsImage.sceneId)
        : null,
      wildlifeNoRecordsPercent: isGbifReady
        ? 100 -
          squaresWithRecordsPercent(
            gbifManifest,
            gbifWindowFor(gbifManifest, stationsImage.sceneId),
          )
        : null,
      isRecentWindow: isGbifReady
        ? new Date(stationsImage.acquiredAt).getUTCFullYear() >=
          gbifManifest.publishingDelay.currentYear
        : false,
    }
  }, [isBlindSpotsView, isAirQualityShown, isGbifShown, stationsImage, gbifManifest])

  const handleGbifChange = (isShown: boolean) => {
    // A card or outline would point at a square no longer on the map.
    if (!isShown) clearSquareSelection()
    navigate({
      search: (previousSearch) => ({ ...previousSearch, gbif: isShown ? true : undefined }),
      replace: true,
      resetScroll: false,
    })
  }

  const handleAirQualityChange = (isShown: boolean) => {
    // A card or highlight would point at a station no longer on the map.
    if (!isShown) clearStationSelection()
    navigate({
      search: (previousSearch) => ({ ...previousSearch, airQuality: isShown ? true : undefined }),
      replace: true,
      resetScroll: false,
    })
  }

  // A popup or a fly-to means the person wants the map: on phones, lower the sheet.
  const handleMarkerSelect = (annotationId: string) => {
    // While aiming a new note, a click picks the spot; it doesn't open other notes.
    if (noteDraft?.stage === 'placing') return
    // One card on the map at a time.
    closeStationPopup()
    closeSquarePopup()
    selectAnnotation(annotationId)
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  // A station's diamond works like a note's marker: a card on the map, then the panel.
  const handleStationSelect = (locationId: number) => {
    if (noteDraft?.stage === 'placing') return
    closePopup()
    closeSquarePopup()
    openStationPopup(locationId)
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  // A records square works the same way: a card on the map, then the panel.
  const handleSquareSelect = (squareIndex: number) => {
    if (noteDraft?.stage === 'placing') return
    closePopup()
    closeStationPopup()
    openSquarePopup(squareIndex)
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  // From the busiest-squares list: the card opens on the map and the map moves to it.
  const handleShowSquareOnMap = (squareIndex: number) => {
    closePopup()
    closeStationPopup()
    showSquareOnMap(squareIndex)
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  const handleSquareMoreInPanel = () => {
    if (popupSquareIndex !== null) {
      revealSquareInPanel(popupSquareIndex)
    }
    setActivePanelTab('layers')
    if (isSmallScreen) {
      setSheetSnap('half')
    }
  }

  const handleStationMoreInPanel = () => {
    if (popupStationId !== null) {
      revealStationInPanel(popupStationId)
    }
    setActivePanelTab('layers')
    if (isSmallScreen) {
      setSheetSnap('half')
    }
  }

  const handleLocate = (annotationId: string) => {
    const annotationToLocate = annotations.find((annotation) => annotation.id === annotationId)
    if (!annotationToLocate) return
    requestLocate(annotationToLocate.view.camera)
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  const handlePopupLocate = () => {
    if (popupAnnotationId) {
      handleLocate(popupAnnotationId)
    }
  }

  // The marker click already selected the note, so the Notes tab opens with it expanded.
  const handlePopupMoreInPanel = () => {
    if (popupAnnotationId) {
      requestReveal(popupAnnotationId)
    }
    closePopup()
    setActivePanelTab('notes')
    if (isSmallScreen) {
      setSheetSnap('half')
    }
  }

  // Adding a note: aim on the map (sheet lowered on phones), then fill the form in the panel.
  const handleStartPlacingNote = () => {
    setNoteStatusMessage(null)
    startPlacingNote()
    if (isSmallScreen) {
      setSheetSnap('collapsed')
    }
  }

  const handleNotePointChosen = (point: readonly [number, number], startsAs?: NoteStart) => {
    setNoteStatusMessage(null)
    placeNoteAt(point, startsAs)
    setActivePanelTab('notes')
    if (isSmallScreen) {
      setSheetSnap('full')
    }
  }

  // The note records the view it was made in and the exact image on screen (with imagery
  // off, the chosen Sentinel-2 scene), so it can say which image it refers to later.
  const handleSaveNote = (values: NoteFormValues) => {
    if (!notePoint) return
    const isLandsatOnScreen = isImageryVisible && isLandsatChosen && landsatPartner !== null
    const image =
      isLandsatOnScreen && landsatPartner
        ? {
            sensor: 'landsat' as const,
            sceneId: landsatPartner.scene.sceneId,
            acquiredAt: landsatPartner.scene.acquiredAt,
            manifestGeneratedAt: landsatManifest.generatedAt,
          }
        : {
            sensor: 'sentinel2' as const,
            sceneId: activeScene.sceneId,
            acquiredAt: activeScene.acquiredAt,
            manifestGeneratedAt: sceneManifest.generatedAt,
          }
    const annotation = buildAnnotationFromForm(values, {
      id: crypto.randomUUID(),
      point: notePoint,
      camera: currentCamera ?? { lng: notePoint[0], lat: notePoint[1], zoom: 15 },
      view: { imagery: imagerySource, sceneId: activeScene.sceneId },
      image,
      createdAt: new Date(),
    })
    const { wasSaved } = annotationStore.create(annotation)
    cancelNoteDraft()
    requestReveal(annotation.id)
    setNoteStatusMessage(
      wasSaved
        ? 'Note saved on this device.'
        : 'Note added for this session only: your browser did not allow saving it.',
    )
  }

  const handleDeleteNote = (annotationId: string) => {
    const { wasRemoved, wasSaved } = annotationStore.remove(annotationId)
    if (!wasRemoved) return
    closePopup()
    setNoteStatusMessage(
      wasSaved
        ? 'Note deleted.'
        : 'Note removed for this session only: your browser did not allow saving the change.',
    )
  }

  return (
    <div className="relative h-full min-h-0 md:grid md:grid-cols-[minmax(0,1fr)_var(--panel-width)] md:grid-rows-[minmax(0,1fr)]">
      {/* On phones, MapLibre's bottom controls (scale bar, attribution) sit above the sheet's peek.
          The credit links' underline is set in index.css: MapLibre's own CSS beats a class here. */}
      <div className="absolute inset-0 max-md:[&_.maplibregl-ctrl-bottom-left]:bottom-[calc(var(--sheet-peek)+0.75rem)] max-md:[&_.maplibregl-ctrl-bottom-right]:bottom-[calc(var(--sheet-peek)+0.75rem)] md:static md:h-full md:min-h-0">
        <MapView
          initialCamera={currentCamera}
          onCameraChange={handleCameraChange}
          initialFitPadding={mapFitPadding}
          dataAttribution={dataAttribution}
          deckLayers={deckLayers}
          pixelGrid={pixelGrid}
          cloudMask={cloudMask}
          isBlindSpotsView={isBlindSpotsView}
          airQualityManifest={isAirQualityShown ? airQualityManifest : null}
          airQualityImage={stationsImage}
          gbifManifest={isGbifShown ? gbifManifest : null}
          selectedStationId={selectedStationId}
          popupStationId={popupStationId}
          onStationSelect={handleStationSelect}
          onStationPopupClose={closeStationPopup}
          onStationMoreInPanel={handleStationMoreInPanel}
          selectedSquareIndex={selectedSquareIndex}
          popupSquareIndex={popupSquareIndex}
          squareFocusRequest={squareFocusRequest}
          onSquareSelect={handleSquareSelect}
          onSquarePopupClose={closeSquarePopup}
          onSquareMoreInPanel={handleSquareMoreInPanel}
          annotationFeatures={annotationFeatures}
          onAnnotationSelect={handleMarkerSelect}
          onAnnotationHover={setHoveredAnnotation}
          hoveredAnnotation={hoveredAnnotation}
          focusTarget={locateRequest}
          popupAnnotation={popupAnnotation}
          onPopupClose={closePopup}
          onPopupLocate={handlePopupLocate}
          onPopupMoreInPanel={handlePopupMoreInPanel}
          isPlacingNote={noteDraft?.stage === 'placing'}
          onNotePointChosen={handleNotePointChosen}
          onNotePlacementCancel={cancelNoteDraft}
        >
          <MapLoadingOverlay
            isLoading={isLoading}
            loadingMessage={{
              title: 'Loading satellite imagery…',
              detail: `${activeImagery.sensorName} · ${formatSceneDate(activeImagery.acquiredAt)} · ${activeImagery.pixelMeters} m`,
            }}
            slowLoadingMessage={SLOW_IMAGERY_LOADING_MESSAGE}
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col items-end gap-2">
            <MapLegend
              activeImagery={isImageryVisible ? activeImagery : null}
              arePixelsEnlarged={areEnlargedPixelsShown}
              maskGrammar={maskGrammar}
              hasAnnotations={annotationsInView.length > 0}
              isBlindSpotsView={isBlindSpotsView}
              airQualityReach={
                isAirQualityShown ? formatMeters(airQualityManifest.assumedReachMeters) : null
              }
              gbifWindowLabel={
                isGbifShown && gbifManifest
                  ? `Within ${gbifManifest.windowHalfDays} days of ${formatSceneDate(stationsImage.acquiredAt)}`
                  : null
              }
              groundGaps={groundGaps}
              hasSilentStation={airQualityManifest.stations.some(
                (station) => stationReadingOn(station, stationsImage.sceneId).status === 'silent',
              )}
              leadingControl={
                // Below about 360 px the two buttons stack, so their labels stay visible.
                <span className="flex items-center gap-2 max-[22.5rem]:flex-col max-[22.5rem]:items-end">
                  {noteDraft === null ? (
                    <AddNoteMapButton onClick={handleStartPlacingNote} />
                  ) : null}
                  <BlindSpotsToggle isOn={isBlindSpotsView} onChange={handleBlindSpotsViewChange} />
                </span>
              }
            />
          </div>
          {/* The place and its size, just above the scale bar (bottom left), clear of the legend. */}
          <div className="pointer-events-none absolute bottom-9 left-2.5 z-10 max-md:bottom-[calc(var(--sheet-peek)+0.75rem+2.25rem)]">
            <MapLocatorChip />
          </div>
        </MapView>
      </div>
      <SidePanel>
        <PanelTabs
          // What the Notes tab will show: in the Blind spots view, only the flagged notes.
          notesCount={annotationsInView.length}
          activeTab={activePanelTab}
          onActiveTabChange={setActivePanelTab}
        >
          <PanelTabs.Layers>
            {/* Its own groups: Now viewing, Sensor and Scenes. */}
            <ImageryControls
              isVisible={isImageryVisible}
              onVisibilityChange={handleImageryVisibilityChange}
              activeScene={activeScene}
              activeImagery={imagerySource}
              onSceneChange={handleSceneChange}
              loadFailureMessage={loadFailureMessage}
              pastFinestDetail={areEnlargedPixelsShown ? activeImagery : null}
            >
              <ImagerySourceControl
                value={imagerySource}
                onValueChange={handleImagerySourceChange}
                isLandsatAvailable={landsatPartner !== null}
              />
            </ImageryControls>
            {/* Data not from the satellite. The Blind spots view is switched from the map. */}
            <LayerGroup title="Other data">
              <GbifControls
                onShowSquareOnMap={handleShowSquareOnMap}
                image={stationsImage}
                isVisible={isGbifShown}
                onVisibilityChange={handleGbifChange}
                manifestState={gbifManifestState}
              />
              <AirQualityControls
                image={stationsImage}
                isVisible={isAirQualityShown}
                onVisibilityChange={handleAirQualityChange}
              />
            </LayerGroup>
            <MethodLink />
          </PanelTabs.Layers>
          <PanelTabs.Notes>
            {notePoint ? (
              // Stays mounted while "Move" re-aims the point, so nothing typed is lost.
              <AddNoteForm
                point={notePoint}
                startsAs={noteDraft?.stage === 'editing' ? noteDraft.startsAs : 'note'}
                onMove={handleStartPlacingNote}
                onCancel={cancelNoteDraft}
                onSave={handleSaveNote}
              />
            ) : (
              <div className="space-y-3">
                {noteDraft?.stage === 'placing' ? (
                  <p className="text-xs text-muted-foreground">
                    Choose a spot on the map for the new note.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={handleStartPlacingNote}>
                      <PlusIcon aria-hidden="true" />
                      Add a note
                    </Button>
                    <DownloadNotesButton annotations={annotations} />
                  </div>
                )}
                <p aria-live="polite" className="text-xs text-muted-foreground empty:hidden">
                  {noteStatusMessage}
                </p>
                <AnnotationList
                  annotations={annotationsInView}
                  hiddenNoteCount={annotations.length - annotationsInView.length}
                  imageOnScreenSceneId={imageOnScreenSceneId}
                  selectedAnnotationId={selectedAnnotationId}
                  onToggle={toggleAnnotation}
                  onLocate={handleLocate}
                  revealRequest={revealRequest}
                  onDelete={handleDeleteNote}
                />
              </div>
            )}
          </PanelTabs.Notes>
        </PanelTabs>
      </SidePanel>
    </div>
  )
}
