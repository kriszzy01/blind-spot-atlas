import { DEMO_BBOX } from '@/app/config'
import type {
  AirQualityManifest,
  AirQualityStation,
  StationReading,
} from '@/features/layers/openaq-stations-schema'

const [west, south, east, north] = DEMO_BBOX
const middleLatitude = (south + north) / 2

/** The two images the fixture stations have readings for. */
export const AUGUST_SCENE_ID = 'S2-2026-08-08'
export const MARCH_SCENE_ID = 'S2-2026-03-23'

/** PM2.5 for the 10:00–11:00 UTC hour of the August pass. */
export function reportedReading(value: number): StationReading {
  return {
    status: 'reported',
    value,
    units: 'µg/m³',
    hourStartsAt: '2026-08-08T10:00:00.000Z',
    hourEndsAt: '2026-08-08T11:00:00.000Z',
  }
}

/** A monitor inside the study area, at its middle; it reported on both images. */
export function makeStation(overrides: Partial<AirQualityStation> = {}): AirQualityStation {
  return {
    locationId: 1,
    name: 'Berlin Example Monitor',
    locality: 'Berlin',
    providerName: 'EEA',
    ownerName: 'Unknown Governmental Organization',
    isReferenceMonitor: true,
    position: [(west + east) / 2, middleLatitude],
    distanceToStudyAreaMeters: 0,
    parameters: [
      { name: 'no2', displayName: 'NO₂', units: 'µg/m³' },
      { name: 'pm25', displayName: 'PM2.5', units: 'µg/m³' },
    ],
    firstMeasuredAt: '2016-01-01T00:00:00.000Z',
    lastMeasuredAt: '2026-11-19T10:00:00.000Z',
    licences: [
      {
        name: 'ODC-BY',
        attributionName: 'Unknown Governmental Organization',
        attributionUrl: null,
      },
    ],
    locationUrl: 'https://api.openaq.org/v3/locations/1',
    readingSensorId: 11,
    readingsBySceneId: {
      [AUGUST_SCENE_ID]: reportedReading(12.4),
      [MARCH_SCENE_ID]: reportedReading(8),
    },
    ...overrides,
  }
}

/** A private sensor 1.2 km east of the study area; it reported in August, silent in March. */
export const eastSensor = makeStation({
  locationId: 2,
  name: 'Backyard on Example Street',
  providerName: 'AirGradient',
  ownerName: 'Alex',
  isReferenceMonitor: false,
  position: [east + 0.0176, middleLatitude],
  distanceToStudyAreaMeters: 1200,
  parameters: [{ name: 'pm25', displayName: 'PM2.5', units: 'µg/m³' }],
  licences: [{ name: 'CC BY 4.0', attributionName: 'Alex', attributionUrl: null }],
  locationUrl: 'https://api.openaq.org/v3/locations/2',
  readingSensorId: 22,
  readingsBySceneId: {
    [AUGUST_SCENE_ID]: reportedReading(15),
    [MARCH_SCENE_ID]: { status: 'silent' },
  },
})

export function makeAirQualityManifest(
  stations: readonly AirQualityStation[] = [makeStation(), eastSensor],
  overrides: Partial<AirQualityManifest> = {},
): AirQualityManifest {
  return {
    generatedAt: '2026-11-19T12:00:00.000Z',
    apiUrl: 'https://api.openaq.org/v3',
    searchBbox: [13.3405, 52.442, 13.4595, 52.508],
    searchMarginMeters: 2000,
    assumedReachMeters: 1000,
    activeWithinDays: 365,
    inactiveStationCount: 3,
    mobileStationCount: 0,
    readingImages: [
      { sceneId: AUGUST_SCENE_ID, acquiredAt: '2026-08-08T10:26:10.329Z' },
      { sceneId: MARCH_SCENE_ID, acquiredAt: '2026-03-23T10:16:09.775Z' },
    ],
    stations: [...stations],
    ...overrides,
  }
}
