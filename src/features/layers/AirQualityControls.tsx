import { useEffect, useId, useMemo, useRef } from 'react'
import { buildAirQualityDataCard } from '@/features/layers/air-quality-data-card'
import { DataCard } from '@/features/layers/DataCard'
import { LayerRow } from '@/features/layers/LayerRow'
import { AIR_QUALITY_LAYER_ID, useLayerUiStore } from '@/features/layers/layer-ui-store'
import {
  airQualityManifest,
  describeReportedCountShort,
  describeStationReading,
  formatMeters,
  formatStationDistance,
  SENSOR_PRECISION_NOTE,
  type StationsImage,
  shareOfAreaWithinReach,
  stationDisplayName,
  stationKindLabel,
  stationReadingOn,
  stationsWithReachOn,
} from '@/features/layers/openaq-stations'
import type { AirQualityManifest } from '@/features/layers/openaq-stations-schema'
import { StationSwatch } from '@/features/layers/StationSwatch'

interface AirQualityControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  /** The image the stations describe: the scene on the timeline (or its Landsat pair). */
  image: StationsImage
  manifest?: AirQualityManifest
}

/**
 * The air-quality row: its switch, how many stations reported around the image on the
 * timeline and how much of the study area their reach covers, and a data card listing every
 * station with what it did that day (the keyboard route to the diamonds on the map).
 */
export function AirQualityControls({
  isVisible,
  onVisibilityChange,
  image,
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
  // Only stations with a reading that day count: a silent station has no reach.
  const reachedPercent = useMemo(
    () =>
      Math.round(
        shareOfAreaWithinReach(
          stationsWithReachOn(manifest, image.sceneId),
          manifest.assumedReachMeters,
        ) * 100,
      ),
    [manifest, image.sceneId],
  )
  const dataCard = useMemo(() => buildAirQualityDataCard(manifest, image), [manifest, image])
  const reach = formatMeters(manifest.assumedReachMeters)

  return (
    <LayerRow
      layerId={AIR_QUALITY_LAYER_ID}
      title="Air-quality stations"
      sourceName="OpenAQ"
      // Two lines, so the tab fits a 900 px window; the card gives the full counts.
      description={`${describeReportedCountShort(manifest, image)}; assumed ${reach} reach covers ${reachedPercent}%.`}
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
              {manifest.stations.map((station) => {
                const reading = stationReadingOn(station, image.sceneId)
                return (
                  <li
                    key={station.locationId}
                    data-location-id={station.locationId}
                    aria-current={station.locationId === selectedStationId ? 'true' : undefined}
                    // The selected station gets a bar on the left, like the open note. No fill:
                    // any tint drops the grey secondary text below AA contrast.
                    style={
                      station.locationId === selectedStationId
                        ? { boxShadow: 'inset 3px 0 0 var(--air-quality-station)' }
                        : undefined
                    }
                    className="-mx-1.5 flex gap-2 px-1.5 py-1.5"
                  >
                    <span className="mt-px">
                      <StationSwatch
                        isMonitor={station.isReferenceMonitor}
                        isSilent={reading.status === 'silent'}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-pretty">{stationDisplayName(station)}</p>
                      <p className="text-pretty text-muted-foreground">
                        {station.isReferenceMonitor
                          ? stationKindLabel(station)
                          : `${stationKindLabel(station)}, ${SENSOR_PRECISION_NOTE}`}{' '}
                        · {formatStationDistance(station)}
                      </p>
                      <p
                        className={
                          reading.status === 'reported'
                            ? 'text-pretty'
                            : 'text-pretty text-muted-foreground'
                        }
                      >
                        {describeStationReading(reading, image.acquiredAt)}
                      </p>
                    </div>
                  </li>
                )
              })}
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
