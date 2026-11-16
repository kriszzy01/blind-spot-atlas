import { createFileRoute } from '@tanstack/react-router'
import { SidePanel } from '@/app/shell/SidePanel'
import { MapView } from '@/features/map/MapView'
import {
  cameraFromSearch,
  type MapCamera,
  mapSearchSchema,
  roundCameraForUrl,
} from '@/features/map/map-camera'

export const Route = createFileRoute('/')({
  validateSearch: mapSearchSchema,
  component: MapRoute,
})

function MapRoute() {
  const mapSearch = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleCameraChange = (camera: MapCamera) => {
    // replace: panning should not fill the browser history.
    navigate({ search: roundCameraForUrl(camera), replace: true, resetScroll: false })
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[minmax(0,1fr)_var(--panel-width)]">
      <MapView initialCamera={cameraFromSearch(mapSearch)} onCameraChange={handleCameraChange} />
      <SidePanel />
    </div>
  )
}
