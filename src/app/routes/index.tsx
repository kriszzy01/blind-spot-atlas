import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { SidePanel } from '@/app/shell/SidePanel'
import { Sentinel2Controls } from '@/features/layers/Sentinel2Controls'
import { findSentinel2Scene, layerSearchSchema } from '@/features/layers/scene-manifest'
import { useSentinel2Layer } from '@/features/layers/sentinel2-layer'
import { MapView } from '@/features/map/MapView'
import {
  cameraFromSearch,
  type MapCamera,
  mapSearchSchema,
  roundCameraForUrl,
} from '@/features/map/map-camera'

const mapRouteSearchSchema = mapSearchSchema.extend(layerSearchSchema.shape)

export const Route = createFileRoute('/')({
  validateSearch: mapRouteSearchSchema,
  component: MapRoute,
})

function MapRoute() {
  const mapRouteSearch = Route.useSearch()
  const navigate = Route.useNavigate()

  const isSentinel2Visible = mapRouteSearch.sentinel2 !== false
  const activeScene = findSentinel2Scene(mapRouteSearch.scene)
  const { sentinel2Layer, hasLoadFailed } = useSentinel2Layer(
    isSentinel2Visible ? activeScene : null,
  )
  const deckLayers = useMemo(() => (sentinel2Layer ? [sentinel2Layer] : []), [sentinel2Layer])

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
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[minmax(0,1fr)_var(--panel-width)]">
      <MapView
        initialCamera={cameraFromSearch(mapRouteSearch)}
        onCameraChange={handleCameraChange}
        deckLayers={deckLayers}
      />
      <SidePanel>
        <Sentinel2Controls
          isVisible={isSentinel2Visible}
          onVisibilityChange={handleSentinel2VisibilityChange}
          activeSceneId={activeScene.sceneId}
          onSceneChange={handleSceneChange}
          hasLoadFailed={hasLoadFailed}
        />
      </SidePanel>
    </div>
  )
}
