import { type BoundingBox, DEMO_BBOX } from '@/app/config'
import {
  type AirQualityManifest,
  type AirQualityStation,
  airQualityManifestSchema,
  type StationReading,
} from '@/features/layers/openaq-stations-schema'
import { formatSceneDate } from '@/features/layers/scene-format'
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

/** The image the stations describe: its scene id and when it was taken. */
export interface StationsImage {
  sceneId: string
  acquiredAt: string
}

/**
 * What the station did around this image. A scene the snapshot has no readings for (data
 * fetched before the scene was picked) counts as silent: nothing is known for that day.
 */
export function stationReadingOn(station: AirQualityStation, sceneId: string): StationReading {
  return station.readingsBySceneId[sceneId] ?? { status: 'silent' }
}

/** Running at the time (reported or silent): the stations a "reported" count is out of. */
export function isRunningOn(station: AirQualityStation, sceneId: string): boolean {
  const { status } = stationReadingOn(station, sceneId)
  return status === 'reported' || status === 'silent'
}

/**
 * Stations whose assumed reach counts for this image: those that reported, plus any without
 * a PM2.5 sensor (they measure other pollutants, so silence about PM2.5 isn't a gap).
 */
export function stationsWithReachOn(
  manifest: AirQualityManifest,
  sceneId: string,
): AirQualityStation[] {
  return manifest.stations.filter((station) => {
    const { status } = stationReadingOn(station, sceneId)
    return status === 'reported' || status === 'not-measured'
  })
}

/** "5 of 6 stations reported PM2.5 on 08 Aug 2026", or the absence when none did. */
export function describeReportedCount(manifest: AirQualityManifest, image: StationsImage): string {
  const running = manifest.stations.filter((station) => isRunningOn(station, image.sceneId))
  const reportedCount = running.filter(
    (station) => stationReadingOn(station, image.sceneId).status === 'reported',
  ).length
  const date = formatSceneDate(image.acquiredAt)
  if (running.length === 0) return `No station was running on ${date}`
  if (reportedCount === 0) return `None of ${running.length} stations reported PM2.5 on ${date}`
  return `${reportedCount} of ${running.length} ${running.length === 1 ? 'station' : 'stations'} reported PM2.5 on ${date}`
}

/** The panel row's short form: "5 of 6 reported PM2.5 on 08 Aug 2026". */
export function describeReportedCountShort(
  manifest: AirQualityManifest,
  image: StationsImage,
): string {
  const running = manifest.stations.filter((station) => isRunningOn(station, image.sceneId))
  const reportedCount = running.filter(
    (station) => stationReadingOn(station, image.sceneId).status === 'reported',
  ).length
  const date = formatSceneDate(image.acquiredAt)
  if (running.length === 0) return `No station running on ${date}`
  return `${reportedCount} of ${running.length} reported PM2.5 on ${date}`
}

/** "10:00–11:00 UTC": the hour a reading averages, never split across lines. */
export function formatReadingHour(hourStartsAt: string, hourEndsAt: string): string {
  return `${hourStartsAt.slice(11, 16)}–${hourEndsAt.slice(11, 16)} UTC`
}

/**
 * One line for what a station did around the image: "PM2.5 5.9 µg/m³ · hourly, 10:00–11:00
 * UTC", or "Silent on 08 Aug 2026: no PM2.5 that day", or not running yet.
 */
export function describeStationReading(reading: StationReading, imageAcquiredAt: string): string {
  const date = formatSceneDate(imageAcquiredAt)
  switch (reading.status) {
    case 'reported':
      return `PM2.5 ${reading.value.toFixed(1)} ${reading.units} · hourly, ${formatReadingHour(reading.hourStartsAt, reading.hourEndsAt)}`
    case 'silent':
      return `Silent on ${date}: no PM2.5 that day`
    case 'not-running-yet':
      return `Not running yet on ${date}`
    case 'not-measured':
      return 'Measures no PM2.5'
  }
}

/** Shown beside a sensor's kind: why its reading is weaker evidence (cited on the data card). */
export const SENSOR_PRECISION_NOTE = 'less precise than a monitor'

/** The credit OpenAQ's terms ask for: OpenAQ and the original sources, by provider. */
export function airQualityCredit(manifest: AirQualityManifest): string {
  const providerNames = [...new Set(manifest.stations.map((station) => station.providerName))]
  return providerNames.length > 0
    ? `Air quality: OpenAQ (${providerNames.join(', ')})`
    : 'Air quality: OpenAQ'
}
