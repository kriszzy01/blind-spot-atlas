import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BBOX } from '../src/app/config.ts'
import {
  buildAirQualityManifest,
  distanceToBoundingBoxMeters,
  expandBoundingBox,
  type OpenAqLocation,
  pickReadingForImage,
  requireOpenAqApiKey,
  type SensorHour,
  sensorDayKey,
  toAirQualityStation,
} from './openaq-stations.ts'

const [west, south, east, north] = DEMO_BBOX
const snapshotDate = new Date('2026-11-19T12:00:00Z')

/** A fixed reference monitor 1 km east of the study area, reporting yesterday. */
function makeLocation(overrides: Partial<OpenAqLocation> = {}): OpenAqLocation {
  return {
    id: 2162,
    name: 'Neukölln-Nansenstraße',
    locality: 'Berlin',
    isMobile: false,
    isMonitor: true,
    provider: { name: 'Umweltbundesamt' },
    owner: { name: 'Berlin Senate' },
    coordinates: { latitude: (south + north) / 2, longitude: east + 0.0147 },
    sensors: [
      { id: 101, parameter: { name: 'no2', units: 'µg/m³', displayName: 'NO₂' } },
      { id: 102, parameter: { name: 'pm10', units: 'µg/m³', displayName: null } },
      { id: 103, parameter: { name: 'no2', units: 'µg/m³', displayName: 'NO₂' } },
    ],
    licenses: [
      {
        name: 'CC BY 4.0',
        attribution: { name: 'Umweltbundesamt', url: 'https://www.umweltbundesamt.de' },
      },
    ],
    datetimeFirst: { utc: '2016-01-01T00:00:00Z' },
    datetimeLast: { utc: '2026-11-18T23:00:00Z' },
    ...overrides,
  }
}

describe('expandBoundingBox', () => {
  it('grows the box by the same distance on every side', () => {
    const grown = expandBoundingBox(DEMO_BBOX, 2000)
    expect(distanceToBoundingBoxMeters([grown[0], (south + north) / 2], DEMO_BBOX)).toBeCloseTo(
      2000,
      -1,
    )
    expect(distanceToBoundingBoxMeters([(west + east) / 2, grown[3]], DEMO_BBOX)).toBeCloseTo(
      2000,
      -1,
    )
  })
})

describe('distanceToBoundingBoxMeters', () => {
  it('is 0 inside the box and grows with distance outside it', () => {
    expect(distanceToBoundingBoxMeters([(west + east) / 2, (south + north) / 2], DEMO_BBOX)).toBe(0)
    // 0.009° of latitude is about 1 km.
    expect(distanceToBoundingBoxMeters([west, north + 0.009], DEMO_BBOX)).toBeCloseTo(1002, -1)
  })
})

describe('toAirQualityStation', () => {
  it('keeps one entry per pollutant and falls back to its name for a missing display name', () => {
    const station = toAirQualityStation(makeLocation(), DEMO_BBOX)
    expect(station?.parameters).toEqual([
      { name: 'no2', displayName: 'NO₂', units: 'µg/m³' },
      { name: 'pm10', displayName: 'pm10', units: 'µg/m³' },
    ])
    expect(station?.distanceToStudyAreaMeters).toBeCloseTo(1000, -2)
    expect(station?.locationUrl).toBe('https://api.openaq.org/v3/locations/2162')
  })

  it('drops stations it cannot draw honestly: mobile, unplaced, silent or measuring nothing', () => {
    expect(toAirQualityStation(makeLocation({ isMobile: true }), DEMO_BBOX)).toBeNull()
    expect(
      toAirQualityStation(
        makeLocation({ coordinates: { latitude: null, longitude: null } }),
        DEMO_BBOX,
      ),
    ).toBeNull()
    expect(toAirQualityStation(makeLocation({ datetimeLast: null }), DEMO_BBOX)).toBeNull()
    expect(toAirQualityStation(makeLocation({ sensors: [] }), DEMO_BBOX)).toBeNull()
  })

  it('keeps only pollutants, named without "mass"', () => {
    const station = toAirQualityStation(
      makeLocation({
        sensors: [
          { id: 104, parameter: { name: 'no2', units: 'µg/m³', displayName: 'NO₂ mass' } },
          { id: 105, parameter: { name: 'relativehumidity', units: '%', displayName: 'RH' } },
          {
            id: 106,
            parameter: { name: 'um003', units: 'particles/cm³', displayName: 'PM0.3 count' },
          },
        ],
      }),
      DEMO_BBOX,
    )
    expect(station?.parameters).toEqual([{ name: 'no2', displayName: 'NO₂', units: 'µg/m³' }])
    // A sensor that measures only weather is not an air-quality station.
    expect(
      toAirQualityStation(
        makeLocation({
          sensors: [
            { id: 107, parameter: { name: 'temperature', units: 'c', displayName: 'Temperature' } },
          ],
        }),
        DEMO_BBOX,
      ),
    ).toBeNull()
  })

  it('keeps a licence without a valid attribution URL, without the URL', () => {
    const station = toAirQualityStation(
      makeLocation({
        licenses: [{ name: 'Open Data', attribution: { name: 'City of Berlin', url: 'n/a' } }],
      }),
      DEMO_BBOX,
    )
    expect(station?.licences).toEqual([
      { name: 'Open Data', attributionName: 'City of Berlin', attributionUrl: null },
    ])
  })
})

describe('buildAirQualityManifest', () => {
  it('lists active fixed stations nearest first and counts the ones it left out', () => {
    const nearStation = makeLocation({
      id: 1,
      coordinates: { latitude: (south + north) / 2, longitude: (west + east) / 2 },
    })
    const farStation = makeLocation({ id: 2 })
    const silentStation = makeLocation({ id: 3, datetimeLast: { utc: '2024-01-01T00:00:00Z' } })
    const mobileSensor = makeLocation({ id: 4, isMobile: true })

    const manifest = buildAirQualityManifest(
      [farStation, silentStation, mobileSensor, nearStation],
      { generatedAt: snapshotDate, studyArea: DEMO_BBOX, readingImages: [], hoursByDay: new Map() },
    )
    expect(manifest.stations.map((station) => station.locationId)).toEqual([1, 2])
    expect(manifest.stations[0]?.distanceToStudyAreaMeters).toBe(0)
    expect(manifest.inactiveStationCount).toBe(1)
    expect(manifest.mobileStationCount).toBe(1)
    expect(manifest.assumedReachMeters).toBe(1000)
  })

  it('records no stations as a valid finding, not an error', () => {
    const manifest = buildAirQualityManifest([], {
      generatedAt: snapshotDate,
      studyArea: DEMO_BBOX,
      readingImages: [],
      hoursByDay: new Map(),
    })
    expect(manifest.stations).toEqual([])
    expect(manifest.inactiveStationCount).toBe(0)
  })
})

describe('requireOpenAqApiKey', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('stops with setup instructions when the key is missing', () => {
    vi.stubEnv('OPENAQ_API_KEY', '')
    expect(() => requireOpenAqApiKey()).toThrow('Copy .env.example to .env')
  })
})

describe('pickReadingForImage', () => {
  const station = {
    readingSensorId: 7,
    firstMeasuredAt: '2020-01-01T00:00:00.000Z',
    parameters: [{ name: 'pm25', displayName: 'PM2.5', units: 'µg/m³' }],
  }
  /** A Sentinel-2 pass at 10:26 UTC. */
  const image = { sceneId: 'S2-08-Aug', acquiredAt: '2026-08-08T10:26:10.329Z' }
  const hour = (startHour: number, value: number): SensorHour => ({
    value,
    hourStartsAt: `2026-08-08T${String(startHour).padStart(2, '0')}:00:00.000Z`,
    hourEndsAt: `2026-08-08T${String(startHour + 1).padStart(2, '0')}:00:00.000Z`,
  })

  it('takes the hour that holds the pass', () => {
    const hoursByDay = new Map([
      [sensorDayKey(7, '2026-08-08'), [hour(8, 5), hour(10, 12.4), hour(11, 20)]],
    ])
    expect(pickReadingForImage(station, image, hoursByDay)).toEqual({
      status: 'reported',
      value: 12.4,
      units: 'µg/m³',
      hourStartsAt: '2026-08-08T10:00:00.000Z',
      hourEndsAt: '2026-08-08T11:00:00.000Z',
    })
  })

  it('falls back to the nearest hour that day, keeping its own times', () => {
    const hoursByDay = new Map([[sensorDayKey(7, '2026-08-08'), [hour(6, 3), hour(13, 9)]]])
    expect(pickReadingForImage(station, image, hoursByDay)).toMatchObject({
      status: 'reported',
      value: 9,
      hourStartsAt: '2026-08-08T13:00:00.000Z',
    })
  })

  it('calls a running station with no hours that day silent', () => {
    expect(pickReadingForImage(station, image, new Map())).toEqual({ status: 'silent' })
  })

  it('tells "not running yet" apart from silent, and notes a station without PM2.5', () => {
    expect(
      pickReadingForImage(
        { ...station, firstMeasuredAt: '2026-09-01T00:00:00.000Z' },
        image,
        new Map(),
      ),
    ).toEqual({ status: 'not-running-yet' })
    expect(pickReadingForImage({ ...station, readingSensorId: null }, image, new Map())).toEqual({
      status: 'not-measured',
    })
  })
})
