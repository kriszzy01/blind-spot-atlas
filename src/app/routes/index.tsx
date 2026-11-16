import { createFileRoute } from '@tanstack/react-router'
import { MapPlaceholder } from '@/app/shell/MapPlaceholder'
import { SidePanel } from '@/app/shell/SidePanel'

export const Route = createFileRoute('/')({
  component: MapRoute,
})

function MapRoute() {
  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[minmax(0,1fr)_var(--panel-width)]">
      <MapPlaceholder />
      <SidePanel />
    </div>
  )
}
