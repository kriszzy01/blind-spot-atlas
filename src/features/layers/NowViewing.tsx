import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/design-system/components/ui/button'
import { ImageAgeBadge } from '@/features/layers/ImageAgeBadge'
import type { LandsatPartner } from '@/features/layers/landsat-manifest'
import {
  type CloudSensor,
  describeAreaCover,
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  formatTimeGap,
  selectionReasonExplanations,
  selectionReasonLabels,
  splitCloudCover,
} from '@/features/layers/scene-format'
import {
  type AreaCover,
  MAX_LANDSAT_PARTNER_GAP_DAYS,
  type Sentinel2Scene,
} from '@/features/layers/scene-manifest-schema'
import { LANDSAT_PIXEL_METERS, SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { cn } from '@/lib/utils'

interface NowViewingProps {
  /** The chosen Sentinel-2 scene; with Landsat on, its partner is what the map shows. */
  scene: Sentinel2Scene
  landsatPartner: LandsatPartner | null
  /** True when the map shows the Landsat half of the pair. */
  isLandsatOnMap: boolean
  /** False when imagery is switched off: the section dims and says so. */
  isImageryVisible: boolean
  /** The scenes before and after this one in date order; null at either end. */
  previousScene: Sentinel2Scene | null
  nextScene: Sentinel2Scene | null
  onSceneChange: (sceneId: string) => void
}

/** One part of a bar: a share of the study area, drawn in its gap pattern. */
interface BarSegment {
  percent: number
  /** The map's pattern for it: the NoData hatch or the LowConfidence dots. */
  patternClassName: 'grammar-nodata-hatch' | 'grammar-lowconfidence-stipple'
}

/**
 * One measured share of the study area as a bar in the map's gap patterns (not the accent,
 * which means "selected" in this panel), with an optional breakdown line under it.
 */
function AreaCoverBar({
  label,
  totalPercent,
  segments,
  breakdown,
}: {
  label: string
  totalPercent: number
  segments: readonly BarSegment[]
  breakdown?: string
}) {
  return (
    <div className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-x-2.5 text-sm">
      <span>{label}</span>
      <span
        aria-hidden="true"
        className="flex h-2.5 overflow-hidden rounded-[3px] border border-border bg-muted"
      >
        {segments.map((segment) => (
          <span
            key={segment.patternClassName}
            className={cn('block h-full', segment.patternClassName)}
            style={{ width: `${segment.percent}%` }}
          />
        ))}
      </span>
      <span className="text-right tabular-nums">{totalPercent}%</span>
      {breakdown ? (
        <span className="col-span-2 col-start-2 mt-1 text-xs text-muted-foreground tabular-nums">
          {breakdown}
        </span>
      ) : null}
    </div>
  )
}

/**
 * ‹ or ›: steps to the scene before or after this one in date order. Named for where it goes
 * ("Previous scene, 23 Mar 2026"); at either end it is disabled and says so.
 */
function SceneStepButton({
  direction,
  targetScene,
  onSceneChange,
}: {
  direction: 'previous' | 'next'
  targetScene: Sentinel2Scene | null
  onSceneChange: (sceneId: string) => void
}) {
  const Icon = direction === 'previous' ? ChevronLeftIcon : ChevronRightIcon
  const label = targetScene
    ? `${direction === 'previous' ? 'Previous' : 'Next'} scene, ${formatSceneDate(targetScene.acquiredAt)}`
    : direction === 'previous'
      ? 'No earlier scene'
      : 'No later scene'
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={label}
      disabled={targetScene === null}
      onClick={() => {
        if (targetScene) onSceneChange(targetScene.sceneId)
      }}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

/** True when the band measured 0% cloud (certain + possible) and 0% shadow over the area. */
function isClearOverArea(areaCover: AreaCover, sensor: CloudSensor): boolean {
  return (
    splitCloudCover(areaCover, sensor).totalPercent === 0 &&
    Math.round(areaCover.shadowPercent) === 0
  )
}

/** "What am I looking at?": the image on the map, its cloud, and why it was picked. */
export function NowViewing({
  scene,
  landsatPartner,
  isLandsatOnMap,
  isImageryVisible,
  previousScene,
  nextScene,
  onSceneChange,
}: NowViewingProps) {
  const landsatOnMap = isLandsatOnMap ? landsatPartner : null
  const image = landsatOnMap
    ? {
        acquiredAt: landsatOnMap.scene.acquiredAt,
        platform: landsatOnMap.scene.platform,
        pixelMeters: LANDSAT_PIXEL_METERS,
        areaCover: landsatOnMap.scene.areaCover,
        sensor: 'landsat' as const,
      }
    : {
        acquiredAt: scene.acquiredAt,
        platform: scene.platform,
        pixelMeters: SENTINEL2_PIXEL_METERS,
        areaCover: scene.areaCover,
        sensor: 'sentinel2' as const,
      }
  const pairedLine = landsatOnMap
    ? // The pairing's gap is Landsat relative to Sentinel-2; seen from Landsat it flips.
      `Paired Sentinel-2 pass: ${formatPlatform(scene.platform)} · ${formatTimeGap(-landsatOnMap.pairing.gapDays)} · ${describeAreaCover(scene.areaCover, 'sentinel2')}`
    : landsatPartner
      ? `Paired Landsat pass: ${formatPlatform(landsatPartner.scene.platform)} · ${formatTimeGap(landsatPartner.pairing.gapDays)} · ${describeAreaCover(landsatPartner.scene.areaCover, 'landsat')}`
      : `No Landsat pass within ${MAX_LANDSAT_PARTNER_GAP_DAYS} days to pair with.`

  return (
    // Dimmed with the muted text colour, not opacity, so every line keeps AA contrast.
    <div className={cn(!isImageryVisible && 'text-muted-foreground')}>
      {isImageryVisible ? null : <p className="mb-3 text-xs">Imagery is off.</p>}
      {/* The date lines up with every line below it; ‹ › pair at the right edge, like a
          calendar's month header, so switching scenes is obvious without the timeline. */}
      <div className="flex items-center justify-between gap-3">
        <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
          {formatSceneDate(image.acquiredAt)}
        </p>
        <div className="flex shrink-0 gap-1">
          <SceneStepButton
            direction="previous"
            targetScene={previousScene}
            onSceneChange={onSceneChange}
          />
          <SceneStepButton direction="next" targetScene={nextScene} onSceneChange={onSceneChange} />
        </div>
      </div>
      {/* One details line, age included: it isn't a second pill competing with the tag. */}
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {formatPlatform(image.platform)} · {formatSceneTime(image.acquiredAt)} · {image.pixelMeters}{' '}
        m · <ImageAgeBadge acquiredAt={image.acquiredAt} />
      </p>
      {/* Bars on every scene, clear ones too, so scenes compare at a glance. */}
      <AreaCoverBars
        areaCover={image.areaCover}
        sensor={image.sensor}
        isDimmed={!isImageryVisible}
      />
      {isClearOverArea(image.areaCover, image.sensor) ? (
        // A measured result, not a missing one, naming its source: and only about cloud and
        // shadow (resolution and revisit gaps remain, shown elsewhere).
        <p className="mt-1.5 text-xs text-pretty text-muted-foreground">
          Quality band found no cloud or shadow over this area.
        </p>
      ) : (
        // Where the numbers come from stays visible, next to them.
        <p className="mt-1.5 text-xs text-pretty text-muted-foreground">
          From the scene&apos;s quality band.
        </p>
      )}
      {/* Supporting information: quieter than the date, at the details line's size and colour. */}
      {/* The curation rule is named here, where the reason is explained (not as a pill by
          the date, where it competed with it). */}
      <p className="mt-3 text-xs font-medium text-muted-foreground">
        Why this scene ·{' '}
        <span className="text-foreground">{selectionReasonLabels[scene.selectionReason]}</span>
      </p>
      <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
        {selectionReasonExplanations[scene.selectionReason]}
      </p>
      <p className="mt-1 text-sm text-pretty text-muted-foreground tabular-nums">{pairedLine}</p>
    </div>
  )
}

/**
 * Cloud and shadow over the study area, one bar each. Cloud is certain (hatched) then
 * possible (dotted), the same two patterns the map uses, with the split spelled out.
 */
function AreaCoverBars({
  areaCover,
  sensor,
  isDimmed,
}: {
  areaCover: AreaCover
  sensor: CloudSensor
  isDimmed: boolean
}) {
  const cloud = splitCloudCover(areaCover, sensor)
  const shadowPercent = Math.round(areaCover.shadowPercent)
  return (
    <div
      className={cn(
        'mt-3 space-y-2',
        isDimmed &&
          '[&_.grammar-lowconfidence-stipple]:opacity-50 [&_.grammar-nodata-hatch]:opacity-50',
      )}
    >
      <AreaCoverBar
        label="Cloud"
        totalPercent={cloud.totalPercent}
        segments={[
          { percent: cloud.certainPercent, patternClassName: 'grammar-nodata-hatch' },
          { percent: cloud.possiblePercent, patternClassName: 'grammar-lowconfidence-stipple' },
        ]}
        breakdown={`${cloud.certainPercent}% certain · ${cloud.possiblePercent}% possible`}
      />
      <AreaCoverBar
        label="Shadow"
        totalPercent={shadowPercent}
        segments={[{ percent: shadowPercent, patternClassName: 'grammar-nodata-hatch' }]}
      />
    </div>
  )
}
