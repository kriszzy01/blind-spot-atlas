import { DEMO_BBOX } from '@/app/config'
import type {
  AirQualityManifest,
  AirQualityStation,
} from '@/features/layers/openaq-stations-schema'

const [west, south, east, north] = DEMO_BBOX
const middleLatitude = (south + north) / 2

/** A monitor inside the study area, at its middle, measuring NO₂ and PM10. */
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
      { name: 'pm10', displayName: 'PM10', units: 'µg/m³' },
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
    ...overrides,
  }
}

/** A private sensor 1.2 km east of the study area. */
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
    stations: [...stations],
    ...overrides,
  }
}
