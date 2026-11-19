import { useEffect, useId, useMemo, useRef } from 'react'
import { buildAirQualityDataCard } from '@/features/layers/air-quality-data-card'
import { DataCard } from '@/features/layers/DataCard'
import { LayerRow } from '@/features/layers/LayerRow'
import { AIR_QUALITY_LAYER_ID, useLayerUiStore } from '@/features/layers/layer-ui-store'
import {
  airQualityManifest,
  describeStationCounts,
  formatMeters,
  formatStationDistance,
  shareOfAreaWithinReach,
  stationDisplayName,
  stationKindLabel,
} from '@/features/layers/openaq-stations'
import type { AirQualityManifest } from '@/features/layers/openaq-stations-schema'
import { StationSwatch } from '@/features/layers/StationSwatch'
import { formatSceneDate } from '@/features/layers/scene-format'

interface AirQualityControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  manifest?: AirQualityManifest
}

/**
 * The air-quality row: its switch, how much of the study area any station reaches, and a
 * data card listing every station (the keyboard route to the diamonds on the map).
 */
export function AirQualityControls({
  isVisible,
  onVisibilityChange,
  manifest = airQualityManifest,
}: AirQualityControlsProps) {
  const listHeadingId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const selectedStationId = useLayerUiStore((state) => state.selectedStationId)
  const stationRevealRequest = useLayerUiStore((state) => state.stationRevealRequest)

  // Only "More in panel" scrolls the list, as for notes. The row renders a frame after the data
  // card opens, so wait for it.
  useEffect(() => {
    if (!stationRevealRequest) return
    const animationFrame = requestAnimationFrame(() => {
      const revealedRow = listRef.current?.querySelector<HTMLElement>(
        `[data-location-id="${stationRevealRequest.locationId}"]`,
      )
      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      revealedRow?.scrollIntoView?.({
        block: 'center',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    })
    return () => cancelAnimationFrame(animationFrame)
  }, [stationRevealRequest])
  // Both sample the study area on a grid; the map route re-renders on every pan, so keep them.
  const reachedPercent = useMemo(
    () => Math.round(shareOfAreaWithinReach(manifest.stations, manifest.assumedReachMeters) * 100),
    [manifest],
  )
  const dataCard = useMemo(() => buildAirQualityDataCard(manifest), [manifest])
  const reach = formatMeters(manifest.assumedReachMeters)

  return (
    <LayerRow
      layerId={AIR_QUALITY_LAYER_ID}
      title="Air-quality stations"
      sourceName="OpenAQ"
      description={`${describeStationCounts(manifest)}. An assumed ${reach} reach covers ${reachedPercent}% of the area.`}
      isVisible={isVisible}
      onVisibilityChange={onVisibilityChange}
    >
      <div className="space-y-3">
        <section aria-labelledby={listHeadingId}>
          <h3 id={listHeadingId} className="text-xs font-medium text-muted-foreground">
            Stations, nearest first
          </h3>
          {manifest.stations.length === 0 ? (
            <p className="mt-1 text-xs">None reports near the study area.</p>
          ) : (
            <ul ref={listRef} className="mt-1.5 divide-y divide-border text-xs">
              {manifest.stations.map((station) => (
                <li
                  key={station.locationId}
                  data-location-id={station.locationId}
                  aria-current={station.locationId === selectedStationId ? 'true' : undefined}
                  // The selected station gets a bar on the left, like the open note. No fill: any
                  // tint drops the grey secondary text below AA contrast.
                  style={
                    station.locationId === selectedStationId
                      ? { boxShadow: 'inset 3px 0 0 var(--air-quality-station)' }
                      : undefined
                  }
                  className="-mx-1.5 flex gap-2 px-1.5 py-1.5"
                >
                  <span className="mt-px">
                    <StationSwatch isMonitor={station.isReferenceMonitor} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-pretty">{stationDisplayName(station)}</p>
                    <p className="text-muted-foreground">
                      {stationKindLabel(station)} · {formatStationDistance(station)}
                    </p>
                    <p className="text-pretty text-muted-foreground">
                      {station.parameters.map((parameter) => parameter.displayName).join(', ')} ·
                      last reading {formatSceneDate(station.lastMeasuredAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="border-t border-border pt-3">
          <DataCard dataCard={dataCard} />
        </div>
      </div>
    </LayerRow>
  )
}
