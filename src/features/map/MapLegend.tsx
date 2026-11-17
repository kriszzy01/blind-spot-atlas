import { LayersIcon, SatelliteIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { isSmallScreen } from '@/lib/small-screen'

interface MapLegendProps {
  /** Whether the Sentinel-2 imagery layer is currently on the map. */
  isSentinel2Active: boolean
  /** Whether Sentinel-2 pixels are currently drawn as enlarged, hard-edged squares. */
  arePixelsEnlarged: boolean
}

/**
 * Collapsible legend for the map's visual language. Lists only what is on the map right
 * now; swatches sample the uncertainty-grammar tokens directly, so the legend can never
 * drift from the styling.
 */
export function MapLegend({ isSentinel2Active, arePixelsEnlarged }: MapLegendProps) {
  const legendId = useId()
  // Phones start collapsed: open, the legend plus the sheet would cover most of the map.
  const [isOpen, setIsOpen] = useState(() => !isSmallScreen())

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        aria-expanded={isOpen}
        aria-controls={legendId}
        aria-label="Map legend"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <LayersIcon aria-hidden="true" />
      </Button>
      {isOpen ? (
        <section
          id={legendId}
          aria-label="Map legend"
          className="w-64 rounded-xl border border-border bg-background/95 p-3 text-xs shadow-md backdrop-blur-sm"
        >
          <h2 className="font-heading font-semibold tracking-wide uppercase">Legend</h2>
          <ul className="mt-2 space-y-2.5">
            {isSentinel2Active ? (
              <li className="flex items-start gap-2.5">
                <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-border bg-muted">
                  <SatelliteIcon aria-hidden="true" className="size-3 text-brand" />
                </span>
                <span>
                  <span className="block font-medium">Sentinel-2 true colour</span>
                  <span className="block text-muted-foreground">
                    {SENTINEL2_PIXEL_METERS} m pixels · Copernicus
                  </span>
                </span>
              </li>
            ) : null}
            <li className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-1.5 h-0 w-6 shrink-0 border-t-2 border-dashed"
                style={{ borderColor: 'var(--grammar-coverage-edge-color)' }}
              />
              <span>
                <span className="block font-medium">Atlas boundary</span>
                <span className="block text-muted-foreground">the area this demo studies</span>
              </span>
            </li>
            {arePixelsEnlarged ? (
              <li className="flex items-start gap-2.5">
                {/* Four hard-edged blocks: the look of enlarged pixels, in neutral tones. */}
                <span
                  aria-hidden="true"
                  className="mt-px grid size-5 shrink-0 grid-cols-2 overflow-hidden rounded-[4px] border border-border"
                >
                  <span className="bg-foreground/15" />
                  <span className="bg-foreground/45" />
                  <span className="bg-foreground/35" />
                  <span className="bg-foreground/20" />
                </span>
                <span>
                  <span className="block font-medium">Enlarged pixels</span>
                  <span className="block text-muted-foreground">
                    each square is one real {SENTINEL2_PIXEL_METERS} m pixel
                  </span>
                </span>
              </li>
            ) : null}
          </ul>
          <p className="mt-2.5 border-t border-border pt-2 text-muted-foreground">
            Hatch means “no data”. A Blind spots toggle is on the way.
          </p>
        </section>
      ) : null}
    </div>
  )
}
