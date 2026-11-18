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

/** "What am I looking at?": the image on the map, its cloud, and why it was picked. */
export function NowViewing({
  scene,
  landsatPartner,
  isLandsatOnMap,
  isImageryVisible,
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
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
          {formatSceneDate(image.acquiredAt)}
        </p>
        <span className="rounded-full border border-border px-2 py-px text-xs font-medium">
          {selectionReasonLabels[scene.selectionReason]}
        </span>
        <ImageAgeBadge acquiredAt={image.acquiredAt} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {formatPlatform(image.platform)} · {formatSceneTime(image.acquiredAt)} · {image.pixelMeters}{' '}
        m pixels
      </p>
      <AreaCoverBars
        areaCover={image.areaCover}
        sensor={image.sensor}
        isDimmed={!isImageryVisible}
      />
      <p className="mt-1.5 text-xs text-pretty text-muted-foreground">
        Measured over this study area from the scene&apos;s own quality band.
      </p>
      <p className="mt-3 text-sm text-pretty">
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
