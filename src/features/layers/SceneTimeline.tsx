import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { useEffect, useId, useRef, useState } from 'react'
import { RadioGroup } from '@/design-system/components/ui/radio-group'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import {
  formatSceneDate,
  formatSceneDayMonth,
  selectionReasonLabels,
  splitCloudCover,
} from '@/features/layers/scene-format'
import { type ImagerySource, sceneManifest } from '@/features/layers/scene-manifest'
import {
  layoutTimelineLabels,
  timelineFraction,
  timelineMonthTicks,
} from '@/features/layers/scene-timeline-layout'
import { cn } from '@/lib/utils'

const MONTHS_PER_YEAR = 12
/** Label widths for the layout (two short lines at text-xs; the Landsat line is longer). */
const SENTINEL2_LABEL_WIDTH_PX = 64
const LANDSAT_LABEL_WIDTH_PX = 118

interface SceneTimelineProps {
  activeSceneId: string
  /** Labels show the cloud of the sensor on the map, so they always match it. */
  activeImagery: ImagerySource
  onSceneChange: (sceneId: string) => void
}

/** The width of an element, kept up to date; null until measured (or without ResizeObserver). */
function useElementWidth<ElementType extends HTMLElement>() {
  const elementRef = useRef<ElementType>(null)
  const [width, setWidth] = useState<number | null>(null)
  useEffect(() => {
    const element = elementRef.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [elementRef, width] as const
}

/**
 * The curated scenes on a 12-month line, one dot per Sentinel-2 + Landsat pair at its real
 * date. A radio group: one tab stop, arrow keys move between scenes in date order.
 */
export function SceneTimeline({ activeSceneId, activeImagery, onSceneChange }: SceneTimelineProps) {
  const headingId = useId()
  const footnoteId = useId()
  const [trackRef, trackWidth] = useElementWidth<HTMLDivElement>()
  const { sentinel2Scenes, scenesCoveringArea, medianAreaCloudPercent, searchPeriod } =
    sceneManifest

  // Date order, so the arrow keys move along the line the way it reads.
  const timelineScenes = [...sentinel2Scenes]
    .sort((first, second) => Date.parse(first.acquiredAt) - Date.parse(second.acquiredAt))
    .map((scene) => {
      const landsatPartner = activeImagery === 'landsat' ? findLandsatPartner(scene.sceneId) : null
      // The same headline as Now viewing: certain + possible, for the sensor on the map.
      const cloudPercent = landsatPartner
        ? splitCloudCover(landsatPartner.scene.areaCover, 'landsat').totalPercent
        : splitCloudCover(scene.areaCover, 'sentinel2').totalPercent
      return {
        scene,
        fraction: timelineFraction(scene.acquiredAt, searchPeriod),
        cloudLine: `${cloudPercent}% cloud${landsatPartner ? ' · Landsat' : ''}`,
      }
    })
  const hasLandsatLabels = timelineScenes.some(({ cloudLine }) => cloudLine.endsWith('Landsat'))
  const labelPlacements = layoutTimelineLabels(
    timelineScenes.map(({ fraction }) => fraction),
    trackWidth,
    hasLandsatLabels ? LANDSAT_LABEL_WIDTH_PX : SENTINEL2_LABEL_WIDTH_PX,
  )
  const hasSecondRow = labelPlacements.some((placement) => placement.row === 1)

  return (
    <div className="space-y-2.5">
      <div className="space-y-0.5">
        <p id={headingId} className="text-sm font-medium text-pretty">
          {sentinel2Scenes.length} scenes picked from {scenesCoveringArea} passes in the last{' '}
          {MONTHS_PER_YEAR} months
        </p>
        {/* Says the dots are controls: hollow dots alone read like chart markers. */}
        <p className="text-xs text-pretty text-muted-foreground">
          Select a date to view that scene — or press ←→
        </p>
      </div>
      <div ref={trackRef} className={cn('relative', hasSecondRow ? 'h-29' : 'h-20')}>
        {/* The axis and month ticks are drawing only; each scene's button carries its label. */}
        <div aria-hidden="true">
          <span className="absolute inset-x-0 top-7.5 h-0.5 rounded-full bg-border" />
          {timelineMonthTicks(searchPeriod).map((tick) => {
            const left = `${tick.fraction * 100}%`
            return (
              <span key={tick.fraction}>
                <span className="absolute top-6.5 h-2.5 w-px bg-border" style={{ left }} />
                {tick.label ? (
                  <span
                    className="absolute top-0 -translate-x-1/2 text-[10.5px] leading-none text-muted-foreground"
                    style={{ left }}
                  >
                    {tick.label}
                  </span>
                ) : null}
              </span>
            )
          })}
        </div>
        <RadioGroup
          aria-label="Scenes"
          aria-describedby={`${headingId} ${footnoteId}`}
          value={activeSceneId}
          onValueChange={(selectedSceneId) => {
            if (typeof selectedSceneId === 'string') {
              onSceneChange(selectedSceneId)
            }
          }}
          className="pointer-events-none absolute inset-0 block"
        >
          {timelineScenes.map(({ scene, fraction, cloudLine }, index) => {
            const placement = labelPlacements[index]
            const isSelected = scene.sceneId === activeSceneId
            return (
              <RadioPrimitive.Root
                key={scene.sceneId}
                value={scene.sceneId}
                // The tag isn't on the dot label, so screen readers hear it here.
                aria-label={`${formatSceneDate(scene.acquiredAt)}, ${selectionReasonLabels[scene.selectionReason]}, ${cloudLine}`}
                // One target per scene: the dot and its label (positioned from the 28 px dot box,
                // whose top sits 17 px down the track). Hovering an unselected scene fills its dot
                // and underlines its label, so the dots read as controls, not chart markers.
                className={cn(
                  'group/dot pointer-events-auto absolute top-7.75 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  '[&:hover_.scene-label]:underline [&:hover_.scene-label]:underline-offset-2',
                  '[&:not([data-checked]):hover_.scene-cloud]:text-foreground [&:not([data-checked]):hover_.scene-dot]:size-3.5 [&:not([data-checked]):hover_.scene-dot]:bg-muted-foreground',
                )}
                style={{ left: `${fraction * 100}%` }}
              >
                <span
                  aria-hidden="true"
                  className="scene-dot size-3 rounded-full border-2 border-foreground bg-background group-data-checked/dot:size-4 group-data-checked/dot:border-primary group-data-checked/dot:bg-primary group-data-checked/dot:ring-2 group-data-checked/dot:ring-primary group-data-checked/dot:ring-offset-2 group-data-checked/dot:ring-offset-background"
                />
                {placement?.row === 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-[25px] left-1/2 h-10.5 w-px bg-border"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    'scene-label absolute left-1/2 text-xs leading-tight whitespace-nowrap',
                    placement?.row === 1 ? 'top-[67px]' : 'top-[33px]',
                    placement?.align === 'center' && '-translate-x-1/2 text-center',
                    placement?.align === 'end' && '-translate-x-full text-right',
                    isSelected && 'font-semibold',
                  )}
                >
                  <span className="block tabular-nums">
                    {formatSceneDayMonth(scene.acquiredAt)}
                  </span>
                  <span
                    className={cn(
                      'scene-cloud block text-[11px] tabular-nums',
                      isSelected ? 'font-medium' : 'font-normal text-muted-foreground',
                    )}
                  >
                    {cloudLine}
                  </span>
                </span>
              </RadioPrimitive.Root>
            )
          })}
        </RadioGroup>
      </div>
      <p id={footnoteId} className="text-xs text-pretty text-muted-foreground">
        Over an area this small, cloud is close to all or nothing: the median pass had{' '}
        {Math.round(medianAreaCloudPercent)}% cloud here.
      </p>
    </div>
  )
}
