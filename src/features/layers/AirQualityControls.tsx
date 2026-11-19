import { useId, useMemo } from 'react'
import { buildAirQualityDataCard } from '@/features/layers/air-quality-data-card'
import { DataCard } from '@/features/layers/DataCard'
import { LayerRow } from '@/features/layers/LayerRow'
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
  // Both sample the study area on a grid; the map route re-renders on every pan, so keep them.
  const reachedPercent = useMemo(
    () => Math.round(shareOfAreaWithinReach(manifest.stations, manifest.assumedReachMeters) * 100),
    [manifest],
  )
  const dataCard = useMemo(() => buildAirQualityDataCard(manifest), [manifest])
  const reach = formatMeters(manifest.assumedReachMeters)

  return (
    <LayerRow
      layerId="openaq"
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
            <ul className="mt-1.5 divide-y divide-border text-xs">
              {manifest.stations.map((station) => (
                <li key={station.locationId} className="flex gap-2 py-1.5 first:pt-0 last:pb-0">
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
