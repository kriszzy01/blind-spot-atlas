import { LayersIcon, SatelliteIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import { annotationKindLabels } from '@/features/annotations/annotation-format'
import { annotationKinds } from '@/features/annotations/annotation-schema'
import { isSmallScreen } from '@/lib/small-screen'

/** The imagery currently on the map. */
export interface LegendImagery {
  sensorName: string
  sourceName: string
  pixelMeters: number
}

interface MapLegendProps {
  /** The imagery layer on the map, or null when imagery is switched off. */
  activeImagery: LegendImagery | null
  /** Whether that imagery's pixels are currently drawn as enlarged, hard-edged squares. */
  arePixelsEnlarged: boolean
  /** Which mask grammars are on the map right now (from the scene's quality band). */
  maskGrammar: { hasNoData: boolean; hasLowConfidence: boolean }
  /** Whether any notes are on the map. */
  hasAnnotations: boolean
}

/**
 * Collapsible legend for the map's visual language. Lists only what is on the map right
 * now; swatches sample the uncertainty-grammar tokens directly, so the legend can never
 * drift from the styling.
 */
export function MapLegend({
  activeImagery,
  arePixelsEnlarged,
  maskGrammar,
  hasAnnotations,
}: MapLegendProps) {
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
            {activeImagery ? (
              <li className="flex items-start gap-2.5">
                <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-border bg-muted">
                  <SatelliteIcon aria-hidden="true" className="size-3 text-brand" />
                </span>
                <span>
                  <span className="block font-medium">{activeImagery.sensorName} true colour</span>
                  <span className="block text-muted-foreground">
                    {activeImagery.pixelMeters} m pixels · {activeImagery.sourceName}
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
            {activeImagery && arePixelsEnlarged ? (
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
                    each square is one real {activeImagery.pixelMeters} m pixel
                  </span>
                </span>
              </li>
            ) : null}
            {maskGrammar.hasNoData ? (
              <li className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="grammar-nodata-hatch mt-px size-5 shrink-0 rounded-[4px] border border-border bg-muted"
                />
                <span>
                  <span className="block font-medium">Not observed</span>
                  <span className="block text-muted-foreground">
                    cloud, cirrus, shadow or no data, per the scene&apos;s own quality band
                  </span>
                </span>
              </li>
            ) : null}
            {maskGrammar.hasLowConfidence ? (
              <li className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="grammar-lowconfidence-stipple mt-px size-5 shrink-0 rounded-[4px] border border-border bg-muted"
                />
                <span>
                  <span className="block font-medium">Possibly cloud</span>
                  <span className="block text-muted-foreground">
                    possibly cloud or next to cloud, per the quality band
                  </span>
                </span>
              </li>
            ) : null}
            {hasAnnotations ? (
              <li>
                <span className="block font-medium">Notes, by kind</span>
                <ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1">
                  {annotationKinds.map((kind) => (
                    <li key={kind} className="flex items-center gap-1.5">
                      <AnnotationKindSwatch kind={kind} />
                      {annotationKindLabels[kind]}
                    </li>
                  ))}
                </ul>
                <span className="mt-1 block text-muted-foreground">
                  Soft circle: roughly how big. Faded with a date: made on another image.
                </span>
              </li>
            ) : null}
          </ul>
          <p className="mt-2.5 border-t border-border pt-2 text-muted-foreground">
            Hatch means “not observed”; dots mean “low confidence”. Masks cover the study area only.
          </p>
        </section>
      ) : null}
    </div>
  )
}
