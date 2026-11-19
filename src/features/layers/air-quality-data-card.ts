import { type DataCardContent, dataCardSchema } from '@/features/layers/data-card-schema'
import { VERIFIED_SOURCES } from '@/features/layers/data-card-sources'
import {
  describeReportedCount,
  describeStationCounts,
  formatMeters,
  reachedPercentOn,
  type StationsImage,
} from '@/features/layers/openaq-stations'
import type { AirQualityManifest } from '@/features/layers/openaq-stations-schema'
import { formatSceneDate } from '@/features/layers/scene-format'
import { STUDY_GRID_CELL_METERS } from '@/lib/study-grid'

/** "a, b and c". */
function joinWithAnd(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** "1 monitor", "3 sensors". */
function countOf(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}

/**
 * The OpenAQ data card for the image on the timeline. It leads with what isn't measured: which
 * stations were silent that day, how much of the study area sits outside every reach, and
 * that the reach itself is our simplification. Each claim cites the snapshot, OpenAQ's own
 * docs and terms, the EU siting rules or the US EPA.
 */
export function buildAirQualityDataCard(
  manifest: AirQualityManifest,
  image: StationsImage,
): DataCardContent {
  const { stations } = manifest
  const monitorCount = stations.filter((station) => station.isReferenceMonitor).length
  const sensorCount = stations.length - monitorCount
  const reach = formatMeters(manifest.assumedReachMeters)
  const imageDate = formatSceneDate(image.acquiredAt)
  const reachedPercent = reachedPercentOn(manifest, image.sceneId)
  const firstReadingSensorId = stations.find(
    (station) => station.readingSensorId !== null,
  )?.readingSensorId
  const pollutantNames = [
    ...new Set(
      stations.flatMap((station) => station.parameters.map((parameter) => parameter.displayName)),
    ),
  ].sort()
  const leftOut = [
    manifest.inactiveStationCount > 0
      ? `${manifest.inactiveStationCount} silent for over ${Math.round(manifest.activeWithinDays / 30.44)} months`
      : null,
    manifest.mobileStationCount > 0 ? `${manifest.mobileStationCount} mobile` : null,
  ].filter((part) => part !== null)
  // Licence names with the attributions OpenAQ lists for them, e.g. "CC BY 4.0 (Bene, Denis)".
  const attributionsByLicence = new Map<string, Set<string>>()
  for (const licence of stations.flatMap((station) => station.licences)) {
    const names = attributionsByLicence.get(licence.name) ?? new Set<string>()
    names.add(licence.attributionName)
    attributionsByLicence.set(licence.name, names)
  }
  const licenceSummary = [...attributionsByLicence]
    .map(([licenceName, names]) => `${licenceName} (${[...names].join(', ')})`)
    .join('; ')
  // The search box grows the study area evenly, so its middle is the study area's middle.
  const [west, , east] = manifest.searchBbox
  const middleLongitude = (west + east) / 2
  const eastCount = stations.filter((station) => station.position[0] > middleLongitude).length

  return dataCardSchema.parse({
    layerId: 'openaq',
    fields: [
      {
        term: 'Source',
        value: `OpenAQ v3 API: fixed stations within ${formatMeters(manifest.searchMarginMeters)} of the study area, fetched ${formatSceneDate(manifest.generatedAt)}`,
        sourceIds: ['snapshot', VERIFIED_SOURCES.openAqLocations.id],
        needsVerification: false,
      },
      {
        term: 'Stations',
        value: `${describeStationCounts(manifest)}, reporting in the last 12 months${leftOut.length > 0 ? `; ${joinWithAnd(leftOut)} left off the map` : ''}`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'On this image',
        value: `${describeReportedCount(manifest, image)}. A station silent that day is drawn muted and struck through, with no ring: it measured nothing then`,
        sourceIds: ['readings'],
        needsVerification: false,
      },
      {
        term: 'Reading',
        value:
          "PM2.5, the one pollutant every station here measures: OpenAQ's hourly average for the hour holding the image's pass, or the nearest hour that day, labelled with its own times (OpenAQ stamps each hour at its end). A raw value, with no air-quality index",
        sourceIds: [
          'readings',
          VERIFIED_SOURCES.openAqSensorHours.id,
          VERIFIED_SOURCES.openAqDatesAndTimes.id,
        ],
        needsVerification: false,
      },
      {
        term: 'Kinds',
        value: `${countOf(monitorCount, 'monitor')} and ${countOf(sensorCount, 'sensor')}, as OpenAQ labels them (its isMonitor flag). Sensors are named by their maker only: a sensor's name and owner can point at someone's home`,
        sourceIds: ['snapshot', VERIFIED_SOURCES.openAqLocations.id],
        needsVerification: false,
      },
      {
        term: 'Precision',
        value:
          'sensors are less precise than monitors. The US EPA notes that “sensor data quality is highly variable” and that sensors “will not meet the stringent requirements for air quality instruments used for regulatory purposes”',
        sourceIds: [VERIFIED_SOURCES.epaSensorPerformance.id],
        needsVerification: false,
      },
      {
        term: 'Measures',
        value:
          pollutantNames.length > 0
            ? `${joinWithAnd(pollutantNames)}, though not every station measures each one (see the list)`
            : 'nothing near here',
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
      {
        term: 'Assumed reach',
        value: `a fixed ${reach} ring around each station that reported, our simplification, not a property of the station. On ${imageDate}, ${reachedPercent}% of the study area lies inside a ring; the rest is not measured at all. Counted on the study area's ${formatMeters(STUDY_GRID_CELL_METERS)} grid: a square counts as reached when its centre is within ${reach} of a station that reported, the same squares the Blind spots view shows`,
        sourceIds: ['reach-rule', 'readings'],
        needsVerification: false,
      },
      {
        term: 'Real reach',
        value:
          "depends on the station's type and surroundings. EU rules site a traffic station to represent a street segment of at least 100 m, an industrial site at least 250 m × 250 m where feasible, and an urban background station several square kilometres. OpenAQ doesn't say which type each station is",
        sourceIds: [VERIFIED_SOURCES.euSamplingPointSiting.id, VERIFIED_SOURCES.openAqLocations.id],
        needsVerification: false,
      },
      {
        term: 'Licence',
        value: `credit OpenAQ and each original source. As OpenAQ lists them: ${licenceSummary || 'none listed'}`,
        sourceIds: [VERIFIED_SOURCES.openAqTerms.id, 'snapshot'],
        needsVerification: false,
      },
      {
        term: 'Cannot see',
        value:
          'the air between stations, the hours a station was silent, or, at any one station, the pollutants it does not measure',
        sourceIds: ['snapshot', 'readings', 'reach-rule'],
        needsVerification: false,
      },
      {
        term: 'Known biases',
        value: `stations stand where agencies and volunteers put them, not on an even grid: ${eastCount} of ${stations.length} lie east of the study area's middle`,
        sourceIds: ['snapshot'],
        needsVerification: false,
      },
    ],
    sources: [
      {
        id: 'snapshot',
        label: `OpenAQ v3 locations in the search box, fetched at build time ${formatSceneDate(manifest.generatedAt)} (needs an API key)`,
        url: `${manifest.apiUrl}/locations?bbox=${manifest.searchBbox.join(',')}`,
      },
      {
        id: 'readings',
        label: `OpenAQ v3 hourly PM2.5 per station for each image's day, fetched at build time ${formatSceneDate(manifest.generatedAt)} (needs an API key)`,
        url:
          firstReadingSensorId === undefined || firstReadingSensorId === null
            ? VERIFIED_SOURCES.openAqSensorHours.url
            : `${manifest.apiUrl}/sensors/${firstReadingSensorId}/hours`,
      },
      {
        id: 'reach-rule',
        label: `This project's assumed ${reach} reach (src/features/layers/openaq-stations-schema.ts)`,
      },
      VERIFIED_SOURCES.openAqLocations,
      VERIFIED_SOURCES.openAqSensorHours,
      VERIFIED_SOURCES.openAqDatesAndTimes,
      VERIFIED_SOURCES.epaSensorPerformance,
      VERIFIED_SOURCES.openAqTerms,
      VERIFIED_SOURCES.euSamplingPointSiting,
    ],
  })
}
