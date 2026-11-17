import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { CheckIcon } from 'lucide-react'
import type { LandsatPartner } from '@/features/layers/landsat-manifest'
import {
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  formatTimeGap,
  selectionReasonExplanations,
  selectionReasonLabels,
} from '@/features/layers/scene-format'
import type { ImagerySource } from '@/features/layers/scene-manifest'
import {
  type AreaCover,
  MAX_LANDSAT_PARTNER_GAP_DAYS,
  type Sentinel2Scene,
} from '@/features/layers/scene-manifest-schema'
import { cn } from '@/lib/utils'

interface SensorRowProps {
  /** e.g. "Sentinel-2B · 10:16 UTC" (pixel size is on the sensor control above). */
  description: string
  /** Cloud and shadow over the demo area itself, or null when there is no image. */
  areaCover: AreaCover | null
  /** This half is the sensor currently chosen (shown on the map when the card is selected). */
  isOnMap: boolean
}

/** Keeps a number and its unit together when the line wraps. */
function withUnit(value: number, unit: string): string {
  return `${value}\u00a0${unit}`
}

/** One half of a pair: which satellite, when, how coarse, and how cloudy. */
function SensorRow({ description, areaCover, isOnMap }: SensorRowProps) {
  const roundedCloudPercent = areaCover === null ? null : Math.round(areaCover.cloudPercent)
  const roundedShadowPercent = areaCover === null ? 0 : Math.round(areaCover.shadowPercent)
  return (
    <span
      className={cn(
        'flex items-start gap-2 text-xs tabular-nums',
        isOnMap ? 'font-medium text-foreground' : 'text-muted-foreground',
      )}
    >
      <span className="min-w-0 flex-1 text-pretty">
        {description}
        {isOnMap ? (
          // Only the selected card's image is on the map; other cards just bold this row.
          <span className="ml-1.5 hidden rounded-full border border-border px-1.5 font-medium whitespace-nowrap text-foreground group-data-checked:inline">
            on map
          </span>
        ) : null}
      </span>
      {roundedCloudPercent === null ? null : (
        <>
          <span
            aria-hidden="true"
            className="mt-1 h-2 w-10 shrink-0 overflow-hidden rounded-full border border-border bg-background"
          >
            <span
              className="grammar-nodata-hatch block h-full"
              style={{ width: `${roundedCloudPercent}%` }}
            />
          </span>
          {/* Cloud on one line, shadow (when any) on a smaller line below: no wrapping. */}
          <span className="flex shrink-0 flex-col items-end whitespace-nowrap">
            <span>{roundedCloudPercent}% cloud</span>
            {roundedShadowPercent > 0 ? (
              <span className="font-normal text-muted-foreground">
                + {roundedShadowPercent}% shadow
              </span>
            ) : null}
          </span>
        </>
      )}
    </span>
  )
}

interface SceneCardProps {
  scene: Sentinel2Scene
  /** The Landsat image this scene is compared with, or null when none is close enough. */
  landsatPartner: LandsatPartner | null
  /** Which half of the pair the map is showing. */
  activeImagery: ImagerySource
}

/**
 * One selectable comparison: a Sentinel-2 scene and its Landsat partner, picked together.
 * Both halves are described, and the one on the map is marked, so the card always matches
 * the image on screen. A Base UI radio rendered as a card; use inside a RadioGroup.
 */
export function SceneCard({ scene, landsatPartner, activeImagery }: SceneCardProps) {
  const landsatDescription = landsatPartner
    ? `${formatPlatform(landsatPartner.scene.platform)} · ${formatTimeGap(landsatPartner.pairing.gapDays)}`
    : `Landsat · none within ${withUnit(MAX_LANDSAT_PARTNER_GAP_DAYS, 'days')}`

  return (
    <RadioPrimitive.Root
      value={scene.sceneId}
      className="group flex w-full flex-col gap-1.5 rounded-lg border border-border bg-background p-3 text-left outline-none transition-colors hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary data-checked:ring-1 data-checked:ring-primary"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold tabular-nums">{formatSceneDate(scene.acquiredAt)}</span>
        <span className="flex items-center gap-2">
          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium">
            {selectionReasonLabels[scene.selectionReason]}
          </span>
          <RadioPrimitive.Indicator className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />
          </RadioPrimitive.Indicator>
        </span>
      </span>
      <span className="flex flex-col gap-1">
        <SensorRow
          description={`${formatPlatform(scene.platform)} · ${formatSceneTime(scene.acquiredAt)}`}
          areaCover={scene.areaCover}
          isOnMap={activeImagery === 'sentinel2'}
        />
        <SensorRow
          description={landsatDescription}
          areaCover={landsatPartner ? landsatPartner.scene.areaCover : null}
          isOnMap={activeImagery === 'landsat' && landsatPartner !== null}
        />
      </span>
      <span className="text-xs text-pretty text-muted-foreground">
        {selectionReasonExplanations[scene.selectionReason]}
      </span>
    </RadioPrimitive.Root>
  )
}
