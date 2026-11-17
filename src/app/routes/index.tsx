import { createFileRoute } from '@tanstack/react-router'
import { SidePanel } from '@/app/shell/SidePanel'
import { LayerGroup } from '@/features/layers/LayerGroup'
import { Sentinel2Controls } from '@/features/layers/Sentinel2Controls'
import { formatSceneDate } from '@/features/layers/scene-format'
import { findSentinel2Scene, layerSearchSchema } from '@/features/layers/scene-manifest'
import {
  isSensorPixelVisiblyEnlarged,
  SENTINEL2_PIXEL_METERS,
} from '@/features/layers/sensor-resolution'
import { useSentinel2Layer } from '@/features/layers/sentinel2-layer'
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

const mapRouteSearchSchema = mapSearchSchema.extend(layerSearchSchema.shape)

const SLOW_SENTINEL2_LOADING_MESSAGE: LoadingMessage = {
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

  const isSentinel2Visible = mapRouteSearch.sentinel2 !== false
  const activeScene = findSentinel2Scene(mapRouteSearch.scene)
  const currentCamera = cameraFromSearch(mapRouteSearch)
  // One check drives the hard-edged pixels, the legend entry and the panel note together.
  const areSentinel2PixelsEnlarged =
    currentCamera !== undefined &&
    isSensorPixelVisiblyEnlarged(SENTINEL2_PIXEL_METERS, currentCamera.zoom, currentCamera.lat)
  const areEnlargedPixelsShown = isSentinel2Visible && areSentinel2PixelsEnlarged

  const {
    sentinel2Layers: deckLayers,
    isLoading,
    hasLoadFailed,
  } = useSentinel2Layer(isSentinel2Visible ? activeScene : null, {
    resampling: areSentinel2PixelsEnlarged ? 'nearest' : 'linear',
  })

  // View state changes use replace: panning and toggling should not fill the browser history.
  const handleCameraChange = (camera: MapCamera) => {
    navigate({
      search: (previousSearch) => ({ ...previousSearch, ...roundCameraForUrl(camera) }),
      replace: true,
      resetScroll: false,
    })
  }

  const handleSentinel2VisibilityChange = (isVisible: boolean) => {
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

  return (
    <div className="relative h-full min-h-0 md:grid md:grid-cols-[minmax(0,1fr)_var(--panel-width)]">
      <div className="absolute inset-0 md:static md:h-full md:min-h-0">
        <MapView
          initialCamera={currentCamera}
          onCameraChange={handleCameraChange}
          deckLayers={deckLayers}
          // The Web Mercator grid no longer matches the hard-edged squares, so it stays off
          // until Step 5 aligns it to each scene's real pixel grid.
          showPixelGrid={false}
        >
          <MapLoadingOverlay
            isLoading={isLoading}
            loadingMessage={{
              title: 'Loading satellite imagery',
              detail: `Sentinel-2 · ${formatSceneDate(activeScene.acquiredAt)} · 10 m`,
            }}
            slowLoadingMessage={SLOW_SENTINEL2_LOADING_MESSAGE}
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col items-end gap-2">
            <MapLegend
              isSentinel2Active={isSentinel2Visible}
              arePixelsEnlarged={areEnlargedPixelsShown}
            />
            <MapLocatorChip />
          </div>
        </MapView>
      </div>
      <SidePanel>
        <LayerGroup title="Imagery">
          <Sentinel2Controls
            isVisible={isSentinel2Visible}
            onVisibilityChange={handleSentinel2VisibilityChange}
            activeScene={activeScene}
            onSceneChange={handleSceneChange}
            hasLoadFailed={hasLoadFailed}
            isPastFinestDetail={areEnlargedPixelsShown}
          />
        </LayerGroup>
      </SidePanel>
    </div>
  )
}
