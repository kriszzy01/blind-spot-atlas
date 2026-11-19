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

/** The layout's label width: two short lines ("23 Mar" over "22% cloud") at text-xs. */
const LABEL_WIDTH_PX = 64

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
  const keyboardHintId = useId()
  const footnoteId = useId()
  const [trackRef, trackWidth] = useElementWidth<HTMLDivElement>()
  const { sentinel2Scenes, medianAreaCloudPercent, searchPeriod } = sceneManifest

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
        // Short on screen (Now viewing names the sensor); screen readers hear it in full.
        cloudLine: `${cloudPercent}% cloud`,
        spokenCloudLine: `${cloudPercent}% cloud${landsatPartner ? ', Landsat' : ''}`,
      }
    })
  const labelPlacements = layoutTimelineLabels(
    timelineScenes.map(({ fraction }) => fraction),
    trackWidth,
    LABEL_WIDTH_PX,
  )

  return (
    // The counts live in the section heading; the arrow-key hint shows only while a scene has
    // keyboard focus (mouse users get the hover state and pointer instead).
    <div className="group/timeline space-y-2">
      {/* Inset from the panel edges, so the end dots and their labels don't touch them. */}
      <div ref={trackRef} className="relative mx-3 h-20">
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
          aria-describedby={`${keyboardHintId} ${footnoteId}`}
          value={activeSceneId}
          onValueChange={(selectedSceneId) => {
            if (typeof selectedSceneId === 'string') {
              onSceneChange(selectedSceneId)
            }
          }}
          className="pointer-events-none absolute inset-0 block"
        >
          {timelineScenes.map(({ scene, fraction, cloudLine, spokenCloudLine }, index) => {
            const placement = labelPlacements[index]
            const isSelected = scene.sceneId === activeSceneId
            return (
              <RadioPrimitive.Root
                key={scene.sceneId}
                value={scene.sceneId}
                // The tag isn't on the dot label, so screen readers hear it here.
                aria-label={`${formatSceneDate(scene.acquiredAt)}, ${selectionReasonLabels[scene.selectionReason]}, ${spokenCloudLine}`}
                // One target per scene: the dot and its label (positioned from the 28 px dot box,
                // whose top sits 17 px down the track). Hovering an unselected scene fills its dot
                // and underlines its label, so the dots read as controls, not chart markers.
                className={cn(
                  'group/dot pointer-events-auto absolute top-7.75 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  // Only unselected scenes underline: on the selected one it would read as a link.
                  '[&:not([data-checked]):hover_.scene-label]:underline [&:not([data-checked]):hover_.scene-label]:underline-offset-2',
                  '[&:not([data-checked]):hover_.scene-cloud]:text-foreground [&:not([data-checked]):hover_.scene-dot]:border-foreground [&:not([data-checked]):hover_.scene-dot]:bg-muted',
                  // Keyboard focus marks the whole scene, label included, not just the dot.
                  '[&:not([data-checked]):focus-visible_.scene-label]:underline [&:not([data-checked]):focus-visible_.scene-label]:underline-offset-2 [&:not([data-checked]):focus-visible_.scene-cloud]:text-foreground',
                )}
                style={{ left: `${fraction * 100}%` }}
              >
                {/* The design system's radio look, so it reads as "pick one", not a data point:
                    unselected is a raised white circle; selected fills teal with a white centre. */}
                <span
                  aria-hidden="true"
                  className="scene-dot grid size-4 place-items-center rounded-full border-[1.5px] border-foreground/45 bg-background shadow-xs group-data-checked/dot:border-primary group-data-checked/dot:bg-primary group-data-checked/dot:ring-2 group-data-checked/dot:ring-primary group-data-checked/dot:ring-offset-2 group-data-checked/dot:ring-offset-background"
                >
                  <span className="hidden size-1.5 rounded-full bg-background group-data-checked/dot:block" />
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'scene-label absolute top-[33px] left-1/2 text-xs leading-tight whitespace-nowrap',
                    placement?.align === 'center' && '-translate-x-1/2 text-center',
                    placement?.align === 'end' && '-translate-x-full text-right',
                    isSelected && 'font-semibold',
                  )}
                  // Slides the label sideways when a neighbour would touch it.
                  style={{ marginLeft: placement?.shiftPx ?? 0 }}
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
      <p
        id={keyboardHintId}
        className="hidden text-xs text-muted-foreground group-has-[:focus-visible]/timeline:block"
      >
        Press ← → to move between scenes.
      </p>
      <p id={footnoteId} className="text-xs text-pretty text-muted-foreground">
        Over an area this small, cloud is close to all or nothing: the median pass had{' '}
        {Math.round(medianAreaCloudPercent)}% cloud here.
      </p>
    </div>
  )
}
