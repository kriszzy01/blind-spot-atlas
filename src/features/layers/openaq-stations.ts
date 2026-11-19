import { type BoundingBox, DEMO_BBOX } from '@/app/config'
import {
  type AirQualityManifest,
  type AirQualityStation,
  airQualityManifestSchema,
} from '@/features/layers/openaq-stations-schema'
import { distanceMeters } from '@/lib/geo'
import airQualityManifestJson from '../../../data/openaq-stations.json'

/** The build-time station snapshot (data/openaq-stations.json), validated once at load. */
export const airQualityManifest = airQualityManifestSchema.parse(airQualityManifestJson)

/** Points per side of the grid that samples the study area for the share within reach. */
const REACH_SAMPLES_PER_SIDE = 100

/**
 * The share (0–1) of the study area within `reachMeters` of any station, sampled on an even
 * grid of points. With no stations it is 0: nothing here is measured.
 */
export function shareOfAreaWithinReach(
  stations: readonly AirQualityStation[],
  reachMeters: number,
  studyArea: BoundingBox = DEMO_BBOX,
  samplesPerSide = REACH_SAMPLES_PER_SIDE,
): number {
  const [west, south, east, north] = studyArea
  let reachedCount = 0
  for (let column = 0; column < samplesPerSide; column++) {
    for (let row = 0; row < samplesPerSide; row++) {
      const samplePoint: [number, number] = [
        west + ((column + 0.5) / samplesPerSide) * (east - west),
        south + ((row + 0.5) / samplesPerSide) * (north - south),
      ]
      if (
        stations.some((station) => distanceMeters(station.position, samplePoint) <= reachMeters)
      ) {
        reachedCount++
      }
    }
  }
  return reachedCount / samplesPerSide ** 2
}

/** "1 km", "500 m": a reach or margin for display, never split between number and unit. */
export function formatMeters(meters: number): string {
  return meters >= 1000 ? `${Number((meters / 1000).toFixed(1))} km` : `${Math.round(meters)} m`
}

/** "Inside the study area", "60 m away", "1.2 km away". */
export function formatStationDistance(station: AirQualityStation): string {
  return station.distanceToStudyAreaMeters === 0
    ? 'Inside the study area'
    : `${formatMeters(station.distanceToStudyAreaMeters)} away`
}

/** OpenAQ's own two kinds: a monitor (its isMonitor flag) or a sensor. */
export function stationKindLabel(station: AirQualityStation): 'Monitor' | 'Sensor' {
  return station.isReferenceMonitor ? 'Monitor' : 'Sensor'
}

/**
 * A station's name as shown on screen. Sensors are named by their maker only: their names and
 * owners can point at someone's home, so the owner is credited in the licence line instead.
 */
export function stationDisplayName(station: AirQualityStation): string {
  return station.isReferenceMonitor ? station.name : `Sensor (${station.providerName})`
}

/** "1 inside the study area, 5 more within 2 km", or what's missing when there are none. */
export function describeStationCounts(manifest: AirQualityManifest): string {
  const insideCount = manifest.stations.filter(
    (station) => station.distanceToStudyAreaMeters === 0,
  ).length
  const outsideCount = manifest.stations.length - insideCount
  const margin = formatMeters(manifest.searchMarginMeters)
  if (manifest.stations.length === 0) return `No station within ${margin} of the study area`
  if (insideCount === 0) return `None inside the study area; ${outsideCount} within ${margin}`
  return outsideCount === 0
    ? `${insideCount} inside the study area, none more within ${margin}`
    : `${insideCount} inside the study area, ${outsideCount} more within ${margin}`
}

/** The credit OpenAQ's terms ask for: OpenAQ and the original sources, by provider. */
export function airQualityCredit(manifest: AirQualityManifest): string {
  const providerNames = [...new Set(manifest.stations.map((station) => station.providerName))]
  return providerNames.length > 0
    ? `Air quality: OpenAQ (${providerNames.join(', ')})`
    : 'Air quality: OpenAQ'
}
