import { MapPinIcon } from 'lucide-react'
import { DEMO_AREA_NAME, DEMO_BBOX } from '@/app/config'
import { boundingBoxSizeKilometers } from '@/lib/geo'

// Derived from DEMO_BBOX, so the chip can never disagree with the outline on the map.
const { widthKilometers, heightKilometers } = boundingBoxSizeKilometers(DEMO_BBOX)
const DEMO_AREA_SIZE_LABEL = `~${widthKilometers.toFixed(1)} × ${heightKilometers.toFixed(1)} km`

/** Small floating chip naming the demo area, so visitors know where they are looking. */
export function MapLocatorChip() {
  return (
    <p className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-border bg-background/90 py-1 pr-3 pl-2 text-xs text-foreground shadow-sm backdrop-blur-sm">
      <MapPinIcon aria-hidden="true" className="size-3.5 text-brand" />
      <span className="font-medium whitespace-nowrap">{DEMO_AREA_NAME}</span>
      <span aria-hidden="true" className="text-muted-foreground">
        ·
      </span>
      <span className="text-muted-foreground tabular-nums">{DEMO_AREA_SIZE_LABEL}</span>
    </p>
  )
}
