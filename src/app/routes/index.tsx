import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { SidePanel } from '@/app/shell/SidePanel'
import { AnnotationList } from '@/features/annotations/AnnotationList'
import { buildAnnotationMapFeatures } from '@/features/annotations/annotation-map-layers'
import { useAnnotations } from '@/features/annotations/annotation-store'
import { useAnnotationUiStore } from '@/features/annotations/annotation-ui-store'
import { ImageryControls } from '@/features/layers/ImageryControls'
import { ImagerySourceControl } from '@/features/layers/ImagerySourceControl'
import { LayerGroup } from '@/features/layers/LayerGroup'
import { findLandsatPartner, landsatManifest } from '@/features/layers/landsat-manifest'
import { signBlobUrl, usePlanetaryComputerToken } from '@/features/layers/planetary-computer-token'
import { formatSceneDate } from '@/features/layers/scene-format'
import {
  findSentinel2Scene,
  type ImagerySource,
  layerSearchSchema,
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
import { useCloudMask } from '@/features/uncertainty/cloud-mask'
import { NO_DATA_GRAMMAR_CATEGORIES } from '@/features/uncertainty/cloud-mask-schema'

const mapRouteSearchSchema = mapSearchSchema.extend(layerSearchSchema.shape)

const SLOW_IMAGERY_LOADING_MESSAGE: LoadingMessage = {
  title: 'Still loading',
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

  // Exactly the image on screen: the Sentinel-2 scene or its Landsat partner (null: none).
  const imageOnScreenSceneId = isImageryVisible
    ? isLandsatChosen && landsatPartner
      ? landsatPartner.scene.sceneId
      : activeScene.sceneId
    : null
  const cloudMask = useCloudMask(imageOnScreenSceneId)

  const annotations = useAnnotations()
  const selectedAnnotationId = useAnnotationUiStore((state) => state.selectedAnnotationId)
  const toggleAnnotation = useAnnotationUiStore((state) => state.toggleAnnotation)
  const selectAnnotation = useAnnotationUiStore((state) => state.selectAnnotation)
  const annotationFeatures = useMemo(
    () => buildAnnotationMapFeatures(annotations, imageOnScreenSceneId, selectedAnnotationId),
    [annotations, imageOnScreenSceneId, selectedAnnotationId],
  )
  // A new object per opened note, so opening it again after panning away moves back to it.
  const annotationFocusPoint = useMemo(() => {
    const selectedAnnotation = annotations.find(
      (annotation) => annotation.id === selectedAnnotationId,
    )
    if (!selectedAnnotation) return null
    const [lng, lat] = selectedAnnotation.target.point
    return { lng, lat }
  }, [annotations, selectedAnnotationId])
  const maskGrammar = useMemo(() => {
    const categories = new Set(cloudMask?.features.map((feature) => feature.properties.category))
    return {
      hasNoData: NO_DATA_GRAMMAR_CATEGORIES.some((category) => categories.has(category)),
      hasLowConfidence: categories.has('cloud-uncertain'),
    }
  }, [cloudMask])

  const currentCamera = cameraFromSearch(mapRouteSearch)
  // One check drives the hard-edged pixels, the legend entry and the panel note together.
  const arePixelsEnlarged =
    currentCamera !== undefined &&
    isSensorPixelVisiblyEnlarged(activeImagery.pixelMeters, currentCamera.zoom, currentCamera.lat)
  const areEnlargedPixelsShown = isImageryVisible && arePixelsEnlarged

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

  return (
    <div className="relative h-full min-h-0 md:grid md:grid-cols-[minmax(0,1fr)_var(--panel-width)] md:grid-rows-[minmax(0,1fr)]">
      <div className="absolute inset-0 md:static md:h-full md:min-h-0">
        <MapView
          initialCamera={currentCamera}
          onCameraChange={handleCameraChange}
          deckLayers={deckLayers}
          // The Web Mercator grid no longer matches the hard-edged squares, so it stays off
          // until Step 5 aligns it to each scene's real pixel grid.
          showPixelGrid={false}
          cloudMask={cloudMask}
          annotationFeatures={annotationFeatures}
          onAnnotationSelect={selectAnnotation}
          focusPoint={annotationFocusPoint}
        >
          <MapLoadingOverlay
            isLoading={isLoading}
            loadingMessage={{
              title: 'Loading satellite imagery',
              detail: `${activeImagery.sensorName} · ${formatSceneDate(activeImagery.acquiredAt)} · ${activeImagery.pixelMeters} m`,
            }}
            slowLoadingMessage={SLOW_IMAGERY_LOADING_MESSAGE}
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col items-end gap-2">
            <MapLegend
              activeImagery={isImageryVisible ? activeImagery : null}
              arePixelsEnlarged={areEnlargedPixelsShown}
              maskGrammar={maskGrammar}
              hasAnnotations={annotations.length > 0}
            />
            <MapLocatorChip />
          </div>
        </MapView>
      </div>
      <SidePanel>
        <LayerGroup title="Imagery">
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
        </LayerGroup>
        <LayerGroup title="Notes">
          <AnnotationList
            annotations={annotations}
            imageOnScreenSceneId={imageOnScreenSceneId}
            selectedAnnotationId={selectedAnnotationId}
            onToggle={toggleAnnotation}
          />
        </LayerGroup>
      </SidePanel>
    </div>
  )
}
