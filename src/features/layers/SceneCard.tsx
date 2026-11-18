import { Radio as RadioPrimitive } from '@base-ui/react/radio'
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

interface SensorRowProps {
  /** e.g. "Sentinel-2B · 10:16 UTC" (pixel size is on the sensor control above). */
  description: string
  /** Cloud and shadow over the demo area itself. */
  areaCover: AreaCover
}

/** Keeps a number and its unit together when the line wraps. */
function withUnit(value: number, unit: string): string {
  return `${value}\u00a0${unit}`
}

/** "22% cloud · 37% shadow", or just "0% cloud" when there is no shadow. */
export function describeAreaCover(areaCover: AreaCover): string {
  const roundedShadowPercent = Math.round(areaCover.shadowPercent)
  return `${Math.round(areaCover.cloudPercent)}% cloud${roundedShadowPercent > 0 ? ` · ${roundedShadowPercent}% shadow` : ''}`
}

/** The half of the pair the map shows: which satellite, when, and how cloudy, with a bar. */
function SensorRow({ description, areaCover }: SensorRowProps) {
  const roundedCloudPercent = Math.round(areaCover.cloudPercent)
  const roundedShadowPercent = Math.round(areaCover.shadowPercent)
  return (
    <span className="flex items-start gap-2 text-xs font-medium text-foreground tabular-nums">
      <span className="min-w-0 flex-1 text-pretty">{description}</span>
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
 * The half the map shows gets the full line with a cloud bar; the other half one quiet
 * "Paired:" line. Every card names its reason (a pill) and explains it (a sentence).
 * A Base UI radio rendered as a card; use inside a RadioGroup.
 */
export function SceneCard({ scene, landsatPartner, activeImagery }: SceneCardProps) {
  const sentinel2Description = `${formatPlatform(scene.platform)} · ${formatSceneTime(scene.acquiredAt)}`
  const isLandsatOnMap = activeImagery === 'landsat' && landsatPartner !== null
  const pairedLine = isLandsatOnMap
    ? `Paired: ${sentinel2Description} · ${describeAreaCover(scene.areaCover)}`
    : landsatPartner
      ? `Paired: ${formatPlatform(landsatPartner.scene.platform)} · ${formatTimeGap(landsatPartner.pairing.gapDays)} · ${describeAreaCover(landsatPartner.scene.areaCover)}`
      : `Paired: no Landsat pass within ${withUnit(MAX_LANDSAT_PARTNER_GAP_DAYS, 'days')}`

  return (
    <RadioPrimitive.Root
      value={scene.sceneId}
      className="group flex w-full flex-col gap-1.5 rounded-lg border border-border bg-background p-3 text-left outline-none transition-colors hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary data-checked:ring-1 data-checked:ring-primary"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-medium tabular-nums">{formatSceneDate(scene.acquiredAt)}</span>
        <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium">
          {selectionReasonLabels[scene.selectionReason]}
        </span>
      </span>
      <span className="flex flex-col gap-0.5">
        {isLandsatOnMap && landsatPartner ? (
          <SensorRow
            description={`${formatPlatform(landsatPartner.scene.platform)} · ${formatTimeGap(landsatPartner.pairing.gapDays)}`}
            areaCover={landsatPartner.scene.areaCover}
          />
        ) : (
          <SensorRow description={sentinel2Description} areaCover={scene.areaCover} />
        )}
        <span className="text-xs text-pretty text-muted-foreground tabular-nums">{pairedLine}</span>
      </span>
      <span className="text-xs text-pretty text-muted-foreground">
        {selectionReasonExplanations[scene.selectionReason]}
      </span>
    </RadioPrimitive.Root>
  )
}
