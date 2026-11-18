import type { LandsatPartner } from '@/features/layers/landsat-manifest'
import {
  describeAreaCover,
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  formatTimeGap,
  selectionReasonExplanations,
  selectionReasonLabels,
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

/** One measured share of the study area, as a hatched bar (the map's "not observed"). */
function AreaCoverBar({ label, percent }: { label: string; percent: number }) {
  const roundedPercent = Math.round(percent)
  return (
    <div className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2.5 text-sm">
      <span>{label}</span>
      {/* Hatch, not the accent: the accent means "selected" in this panel. */}
      <span
        aria-hidden="true"
        className="h-2.5 overflow-hidden rounded-[3px] border border-border bg-muted"
      >
        <span
          className="grammar-nodata-hatch block h-full"
          style={{ width: `${roundedPercent}%` }}
        />
      </span>
      <span className="text-right tabular-nums">{roundedPercent}%</span>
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
      }
    : {
        acquiredAt: scene.acquiredAt,
        platform: scene.platform,
        pixelMeters: SENTINEL2_PIXEL_METERS,
        areaCover: scene.areaCover,
      }
  const pairedLine = landsatOnMap
    ? // The pairing's gap is Landsat relative to Sentinel-2; seen from Landsat it flips.
      `Paired Sentinel-2 pass: ${formatPlatform(scene.platform)} · ${formatTimeGap(-landsatOnMap.pairing.gapDays)} · ${describeAreaCover(scene.areaCover)}`
    : landsatPartner
      ? `Paired Landsat pass: ${formatPlatform(landsatPartner.scene.platform)} · ${formatTimeGap(landsatPartner.pairing.gapDays)} · ${describeAreaCover(landsatPartner.scene.areaCover)}`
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
      </div>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {formatPlatform(image.platform)} · {formatSceneTime(image.acquiredAt)} · {image.pixelMeters}{' '}
        m pixels
      </p>
      <AreaCoverBars areaCover={image.areaCover} isDimmed={!isImageryVisible} />
      <p className="mt-2 text-xs text-pretty text-muted-foreground">
        Measured over this study area from the scene&apos;s own quality band.
      </p>
      <p className="mt-4 text-sm text-pretty">
        {selectionReasonExplanations[scene.selectionReason]}
      </p>
      <p className="mt-1.5 text-sm text-pretty text-muted-foreground tabular-nums">{pairedLine}</p>
    </div>
  )
}

/** Cloud and shadow over the study area, one bar each. */
function AreaCoverBars({ areaCover, isDimmed }: { areaCover: AreaCover; isDimmed: boolean }) {
  return (
    <div className={cn('mt-4 space-y-2', isDimmed && '[&_.grammar-nodata-hatch]:opacity-50')}>
      <AreaCoverBar label="Cloud" percent={areaCover.cloudPercent} />
      <AreaCoverBar label="Shadow" percent={areaCover.shadowPercent} />
    </div>
  )
}
