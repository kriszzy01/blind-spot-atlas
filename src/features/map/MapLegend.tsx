import { LayersIcon } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import { annotationKindLabels } from '@/features/annotations/annotation-format'
import { annotationKinds } from '@/features/annotations/annotation-schema'
import { ImageAgeBadge } from '@/features/layers/ImageAgeBadge'
import { ReachSwatch, StationSwatch } from '@/features/layers/StationSwatch'
import {
  MAP_CONTROL_CLASS_NAME,
  MAP_CONTROL_IDLE_CLASS_NAME,
} from '@/features/map/map-control-style'
import { isSmallScreen } from '@/lib/small-screen'
import { cn } from '@/lib/utils'

/** The imagery currently on the map. */
export interface LegendImagery {
  sensorName: string
  pixelMeters: number
  /** When the image was taken, for its age beside the sensor. */
  acquiredAt: string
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
  /** The Blind spots view: outside the study area is hatched and only flagged notes show. */
  isBlindSpotsView?: boolean
  /** The air-quality stations' assumed reach, e.g. "1 km", while they're on the map; else null. */
  airQualityReach?: string | null
  /** Whether any station drawn was silent on the image's date (keys the struck-through look). */
  hasSilentStation?: boolean
  /** While the wildlife records are on: their window, e.g. "24 Jul – 23 Aug 2026"; else null. */
  gbifWindowLabel?: string | null
  /**
   * Blind spots view only: the gaps on the ground, as shares of the study grid's squares (the
   * same squares the map draws); null for a layer that is off.
   */
  groundGaps?: {
    airNotMeasuredPercent: number | null
    wildlifeNoRecordsPercent: number | null
    /** The image is from this year, whose records are still being published. */
    isRecentWindow: boolean
  } | null
  /** Controls shown left of the legend button, on the same row (Add a note, Blind spots). */
  leadingControl?: ReactNode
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
  isBlindSpotsView = false,
  airQualityReach = null,
  hasSilentStation = false,
  gbifWindowLabel = null,
  groundGaps = null,
  leadingControl,
}: MapLegendProps) {
  const legendId = useId()
  // Phones start collapsed: open, the legend plus the sheet would cover most of the map.
  const [isOpen, setIsOpen] = useState(() => !isSmallScreen())

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      {/* items-start: when the leading controls stack on narrow screens, the legend button
          stays level with the top one. */}
      <div className="flex items-start gap-2">
        {leadingControl}
        <Button
          // Open looks like an active toggle (filled, as Blind spots when on), not just pressed.
          variant={isOpen ? 'default' : 'outline'}
          size="icon-sm"
          aria-expanded={isOpen}
          aria-controls={legendId}
          aria-label="Map legend"
          onClick={() => setIsOpen((wasOpen) => !wasOpen)}
          className={cn(MAP_CONTROL_CLASS_NAME, !isOpen && MAP_CONTROL_IDLE_CLASS_NAME)}
        >
          <LayersIcon aria-hidden="true" />
        </Button>
      </div>
      {isOpen ? (
        <section
          id={legendId}
          aria-label="Map legend"
          // Never taller than the map leaves room for (header, toolbar row, and on phones the
          // sheet's peek): long legends scroll inside, reachable by keyboard.
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region needs a tab stop so keyboard users can scroll it (axe: scrollable-region-focusable).
          tabIndex={0}
          className="max-h-[calc(100dvh-11rem)] w-54 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background/95 px-3 pt-3 pb-2.5 text-xs shadow-md backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:max-h-[calc(100dvh-8rem-var(--sheet-peek))]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-heading text-[13px] font-semibold">Legend</h2>
            {activeImagery ? (
              <p className="text-right text-[11px] text-muted-foreground">
                {activeImagery.sensorName} · {activeImagery.pixelMeters} m ·{' '}
                <ImageAgeBadge acquiredAt={activeImagery.acquiredAt} />
              </p>
            ) : null}
          </div>
          <div className="divide-y divide-border/60">
            {maskGrammar.hasNoData || maskGrammar.hasLowConfidence ? (
              <LegendSection title="Gaps in this image">
                <ul className="space-y-1.25">
                  {maskGrammar.hasNoData ? (
                    <LegendEntry
                      swatch={<span className={cn(SWATCH_CLASS_NAME, 'grammar-nodata-hatch')} />}
                    >
                      Not observed <span className="text-muted-foreground">· cloud, shadow</span>
                    </LegendEntry>
                  ) : null}
                  {maskGrammar.hasLowConfidence ? (
                    <LegendEntry
                      swatch={
                        <span className={cn(SWATCH_CLASS_NAME, 'grammar-lowconfidence-stipple')} />
                      }
                    >
                      Uncertain{' '}
                      <span className="text-muted-foreground">· band isn&apos;t sure</span>
                    </LegendEntry>
                  ) : null}
                </ul>
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  From the scene&apos;s quality band, study area only.
                </p>
              </LegendSection>
            ) : null}
            <LegendSection title="Map">
              <ul className="space-y-1.25">
                <LegendEntry
                  swatch={
                    // Like the map: dark dashes with light gaps, as wide as the dash itself.
                    <span
                      className="h-0.5 w-4"
                      style={{ backgroundColor: 'var(--grammar-coverage-edge-halo)' }}
                    >
                      <span
                        className="block h-0 w-4 border-t-2 border-dashed"
                        style={{ borderColor: 'var(--grammar-coverage-edge-color)' }}
                      />
                    </span>
                  }
                >
                  Study area
                </LegendEntry>
                {isBlindSpotsView ? (
                  <LegendEntry
                    swatch={
                      // A plain muted veil, not a gap pattern: like the map.
                      <span
                        className={SWATCH_CLASS_NAME}
                        style={{ backgroundColor: 'var(--grammar-out-of-range-veil)' }}
                      />
                    }
                  >
                    Out of range <span className="text-muted-foreground">· outside it</span>
                  </LegendEntry>
                ) : null}
                {activeImagery && arePixelsEnlarged ? (
                  <LegendEntry
                    swatch={
                      // Four hard-edged blocks: the look of enlarged pixels, in neutral tones.
                      <span className={cn(SWATCH_CLASS_NAME, 'grid grid-cols-2 overflow-hidden')}>
                        <span className="bg-foreground/15" />
                        <span className="bg-foreground/45" />
                        <span className="bg-foreground/35" />
                        <span className="bg-foreground/20" />
                      </span>
                    }
                  >
                    One square = one {activeImagery.pixelMeters} m pixel
                  </LegendEntry>
                ) : null}
              </ul>
            </LegendSection>
            {airQualityReach ? (
              <LegendSection title="Air quality">
                <ul className="space-y-1.25">
                  <LegendEntry swatch={<StationSwatch isMonitor />}>Monitor</LegendEntry>
                  <LegendEntry swatch={<StationSwatch isMonitor={false} />}>Sensor</LegendEntry>
                  {hasSilentStation ? (
                    <LegendEntry
                      swatch={<StationSwatch isMonitor isSilent isStandingOut={isBlindSpotsView} />}
                    >
                      Silent that day <span className="text-muted-foreground">· no ring</span>
                    </LegendEntry>
                  ) : null}
                  <LegendEntry swatch={<ReachSwatch />}>
                    Assumed {airQualityReach} reach
                  </LegendEntry>
                </ul>
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  Outside the rings, air isn&apos;t measured.
                </p>
              </LegendSection>
            ) : null}
            {gbifWindowLabel ? (
              <LegendSection title="Wildlife records">
                <ul className="space-y-1.25">
                  <LegendEntry
                    swatch={
                      // The map's three opacity steps, side by side.
                      <span className={cn(SWATCH_CLASS_NAME, 'grid grid-cols-3 overflow-hidden')}>
                        <span style={{ backgroundColor: 'var(--gbif-record)', opacity: 0.28 }} />
                        <span style={{ backgroundColor: 'var(--gbif-record)', opacity: 0.5 }} />
                        <span style={{ backgroundColor: 'var(--gbif-record)', opacity: 0.78 }} />
                      </span>
                    }
                  >
                    1 · 2–9 · 10+ <span className="text-muted-foreground">per 100 m square</span>
                  </LegendEntry>
                </ul>
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  {gbifWindowLabel}. No square: no records, not no wildlife.
                </p>
              </LegendSection>
            ) : null}
            {isBlindSpotsView &&
            groundGaps &&
            (groundGaps.airNotMeasuredPercent !== null ||
              groundGaps.wildlifeNoRecordsPercent !== null) ? (
              // Not the satellite's hatch or dots: these are gaps on the ground, a different kind.
              <LegendSection title="Not measured on the ground">
                <ul className="space-y-1.25">
                  {groundGaps.airNotMeasuredPercent !== null ? (
                    <LegendEntry
                      swatch={
                        <span
                          className="h-3 w-4 rounded-[2px] border-[1.5px] border-dashed"
                          style={{
                            backgroundColor: 'var(--ground-gap-air-fill)',
                            borderColor: 'var(--ground-gap-air-edge)',
                          }}
                        />
                      }
                    >
                      Air not measured{' '}
                      <span className="text-muted-foreground">
                        · {groundGaps.airNotMeasuredPercent}% of the area
                      </span>
                    </LegendEntry>
                  ) : null}
                  {groundGaps.wildlifeNoRecordsPercent !== null ? (
                    <LegendEntry
                      swatch={
                        <span
                          className="h-3 w-4 rounded-[2px] border-[1.5px]"
                          style={{
                            backgroundColor: 'var(--ground-gap-wildlife-fill)',
                            borderColor: 'var(--ground-gap-wildlife-edge)',
                          }}
                        />
                      }
                    >
                      No wildlife records published for this window{' '}
                      <span className="text-muted-foreground">
                        · {groundGaps.wildlifeNoRecordsPercent}%
                      </span>
                    </LegendEntry>
                  ) : null}
                </ul>
                {groundGaps.wildlifeNoRecordsPercent !== null && groundGaps.isRecentWindow ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                    Recent records are still being published, so this window looks emptier than it
                    was.
                  </p>
                ) : null}
              </LegendSection>
            ) : null}
            {hasAnnotations ? (
              <LegendSection title="Notes">
                <ul className="space-y-1.25">
                  {annotationKinds.map((kind) => (
                    <LegendEntry key={kind} swatch={<AnnotationKindSwatch kind={kind} size="sm" />}>
                      {annotationKindLabels[kind]}
                    </LegendEntry>
                  ))}
                  <LegendEntry
                    swatch={
                      <AnnotationKindSwatch kind="situated-knowledge" size="sm" isStale isNeutral />
                    }
                  >
                    Made on another image
                  </LegendEntry>
                  <LegendEntry
                    swatch={
                      <span className="size-3.5 rounded-full border-[1.5px] border-dashed border-muted-foreground" />
                    }
                  >
                    Roughly how big
                  </LegendEntry>
                </ul>
                {isBlindSpotsView ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                    Only notes flagged as blind spots.
                  </p>
                ) : null}
              </LegendSection>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  )
}

/** Swatch box for the gap grammars and pixels: fits the 16 px swatch column. */
const SWATCH_CLASS_NAME = 'h-3 w-4 rounded-[2px] border border-border bg-muted'

/**
 * A legend group. The heading matches the panel's group headings (small, uppercase); the
 * list of groups draws the lines between them.
 */
function LegendSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="py-2 first:pt-2.5 last:pb-0">
      <h3 className="mb-1.5 text-[10.5px] font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </div>
  )
}

/** One legend line: a 16 px swatch column, then the label. */
function LegendEntry({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 leading-4">
      <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
        {swatch}
      </span>
      <span>{children}</span>
    </li>
  )
}
