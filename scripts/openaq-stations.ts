/**
 * Air-quality stations in and around the study area, from OpenAQ's v3 API.
 *
 * Searches a box 2 km wider than the study area, keeps fixed stations that reported in the
 * last 12 months, and writes them nearest first to data/openaq-stations.json, with counts of
 * the mobile and silent ones it left out (so their absence stays visible). For every image the
 * map can show (each Sentinel-2 scene and its Landsat partner) it then records what each
 * station did that day: its hourly PM2.5 nearest the pass, or that it was silent, or not
 * running yet. The API key is read here, at build time, and never reaches the browser.
 *
 * Run on its own with `pnpm data:openaq` (reads the images from data/scenes.json and
 * data/landsat-scenes.json); `pnpm data:fetch` also runs it after picking the scenes.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { type BoundingBox, DEMO_BBOX } from '../src/app/config.ts'
import {
  type LandsatManifest,
  landsatManifestSchema,
} from '../src/features/layers/landsat-manifest-schema.ts'
import {
  type AirQualityManifest,
  type AirQualityStation,
  ASSUMED_REACH_METERS,
  airQualityManifestSchema,
  READING_PARAMETER_NAME,
  type ReadingImage,
  STATION_ACTIVE_WITHIN_DAYS,
  STATION_SEARCH_MARGIN_METERS,
  type StationReading,
} from '../src/features/layers/openaq-stations-schema.ts'
import {
  type SceneManifest,
  sceneManifestSchema,
} from '../src/features/layers/scene-manifest-schema.ts'
import { EARTH_CIRCUMFERENCE_METERS } from '../src/lib/geo.ts'

export const OPENAQ_STATIONS_PATH = new URL('../data/openaq-stations.json', import.meta.url)
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)
const LANDSAT_MANIFEST_PATH = new URL('../data/landsat-scenes.json', import.meta.url)
const OPENAQ_API_URL = 'https://api.openaq.org/v3'
/** 24 hours fit one page of a day's hourly values. */
const HOURS_PAGE_SIZE = 100
/** OpenAQ allows 60 requests a minute; one a second keeps well inside it. */
const REQUEST_SPACING_MS = 1100
/** OpenAQ documents no page-size maximum; 1,000 covers this small box in one page. */
const LOCATIONS_PAGE_SIZE = 1000
/** A guard against paging forever if the API keeps answering full pages. */
const MAX_LOCATION_PAGES = 10
/** OpenAQ truncates bbox coordinates to 4 decimals; round the same way so the URL says so. */
const BBOX_DECIMALS = 4
/**
 * OpenAQ parameter names for air pollutants. Low-cost sensors also report humidity,
 * temperature and raw particle counts (um003); those aren't air quality, so they're left out.
 */
const AIR_POLLUTANT_PARAMETER_NAMES = new Set([
  'pm1',
  'pm25',
  'pm10',
  'no2',
  'no',
  'nox',
  'o3',
  'co',
  'so2',
  'bc',
])

const METERS_PER_DEGREE = EARTH_CIRCUMFERENCE_METERS / 360
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/** The parts of an OpenAQ v3 location this project reads (docs.openaq.org/resources/locations). */
const openAqLocationSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().nullable(),
  locality: z.string().nullable(),
  isMobile: z.boolean(),
  isMonitor: z.boolean(),
  provider: z.object({ name: z.string() }),
  owner: z.object({ name: z.string() }),
  coordinates: z.object({ latitude: z.number().nullable(), longitude: z.number().nullable() }),
  sensors: z.array(
    z.object({
      id: z.number().int().positive(),
      parameter: z.object({
        name: z.string(),
        units: z.string(),
        displayName: z.string().nullable(),
      }),
    }),
  ),
  licenses: z
    .array(
      z.object({
        name: z.string(),
        attribution: z.object({ name: z.string(), url: z.string().nullable() }),
      }),
    )
    .nullable(),
  datetimeFirst: z.object({ utc: z.string() }).nullable(),
  datetimeLast: z.object({ utc: z.string() }).nullable(),
})

const locationsPageSchema = z.object({ results: z.array(openAqLocationSchema) })

/**
 * One hourly value from /v3/sensors/{id}/hours. OpenAQ stamps hours at their end ("03:00
 * represents the data from 02:00 until 02:59", docs.openaq.org/using-the-api/dates-datetimes),
 * so the period's from and to are the hour's start and end.
 */
const openAqHourSchema = z.object({
  value: z.number().nullable(),
  period: z.object({
    datetimeFrom: z.object({ utc: z.string() }),
    datetimeTo: z.object({ utc: z.string() }),
  }),
})

const hoursPageSchema = z.object({ results: z.array(openAqHourSchema) })

export type OpenAqLocation = z.infer<typeof openAqLocationSchema>

/** One hour of a sensor's readings, as kept for matching to an image. */
export interface SensorHour {
  value: number
  hourStartsAt: string
  hourEndsAt: string
}

/** Hours of a sensor on one UTC day, keyed by `sensorDayKey`. */
export type SensorHoursByDay = ReadonlyMap<string, readonly SensorHour[]>

/** The UTC day an image was taken, "2026-08-08". */
export function utcDayOf(timestamp: string): string {
  return new Date(timestamp).toISOString().slice(0, 10)
}

export function sensorDayKey(sensorId: number, utcDay: string): string {
  return `${sensorId}|${utcDay}`
}

/** Every image the map can show: each Sentinel-2 scene and its Landsat partner. */
export function readingImagesFromManifests(
  sceneManifest: SceneManifest,
  landsatManifest: LandsatManifest,
): ReadingImage[] {
  return [
    ...sceneManifest.sentinel2Scenes.map(({ sceneId, acquiredAt }) => ({ sceneId, acquiredAt })),
    ...landsatManifest.landsatScenes.map(({ sceneId, acquiredAt }) => ({ sceneId, acquiredAt })),
  ]
}

/**
 * What a station did around one image: its PM2.5 for the hour holding the pass (or, if that
 * hour is missing, the nearest hour that day, whose own times are kept so the label says so),
 * or that it was silent that day, not running yet, or doesn't measure PM2.5.
 */
export function pickReadingForImage(
  station: Pick<AirQualityStation, 'readingSensorId' | 'firstMeasuredAt' | 'parameters'>,
  image: ReadingImage,
  hoursByDay: SensorHoursByDay,
): StationReading {
  if (station.readingSensorId === null) return { status: 'not-measured' }
  const utcDay = utcDayOf(image.acquiredAt)
  const dayEndsAt = Date.parse(`${utcDay}T00:00:00Z`) + MILLISECONDS_PER_DAY
  if (station.firstMeasuredAt && Date.parse(station.firstMeasuredAt) >= dayEndsAt) {
    return { status: 'not-running-yet' }
  }
  const hours = hoursByDay.get(sensorDayKey(station.readingSensorId, utcDay)) ?? []
  const passTime = Date.parse(image.acquiredAt)
  const distanceFromPass = (hour: SensorHour) => {
    const startsAt = Date.parse(hour.hourStartsAt)
    const endsAt = Date.parse(hour.hourEndsAt)
    return passTime >= startsAt && passTime < endsAt
      ? 0
      : Math.abs((startsAt + endsAt) / 2 - passTime)
  }
  const [nearestHour] = hours.toSorted(
    (first, second) => distanceFromPass(first) - distanceFromPass(second),
  )
  if (!nearestHour) return { status: 'silent' }
  const units =
    station.parameters.find((parameter) => parameter.name === READING_PARAMETER_NAME)?.units ??
    'µg/m³'
  return { status: 'reported', units, ...nearestHour }
}

/** The key from .env; stops with a clear message instead of a 401 when it's missing. */
export function requireOpenAqApiKey(): string {
  const apiKey = process.env.OPENAQ_API_KEY?.trim()
  if (!apiKey) {
    throw new Error(
      'OPENAQ_API_KEY is not set. Copy .env.example to .env and add a free key from https://explore.openaq.org/register',
    )
  }
  return apiKey
}

/** The box grown by `marginMeters` on every side (spherical Earth, fine for a few km). */
export function expandBoundingBox(boundingBox: BoundingBox, marginMeters: number): BoundingBox {
  const [west, south, east, north] = boundingBox
  const latitudeMarginDegrees = marginMeters / METERS_PER_DEGREE
  const middleLatitudeRadians = (((south + north) / 2) * Math.PI) / 180
  const longitudeMarginDegrees = latitudeMarginDegrees / Math.cos(middleLatitudeRadians)
  return [
    west - longitudeMarginDegrees,
    south - latitudeMarginDegrees,
    east + longitudeMarginDegrees,
    north + latitudeMarginDegrees,
  ]
}

/** Straight-line metres from a point to the nearest edge of the box; 0 when inside it. */
export function distanceToBoundingBoxMeters(
  [longitude, latitude]: readonly [number, number],
  [west, south, east, north]: BoundingBox,
): number {
  const nearestLongitude = Math.min(Math.max(longitude, west), east)
  const nearestLatitude = Math.min(Math.max(latitude, south), north)
  const latitudeRadians = (((latitude + nearestLatitude) / 2) * Math.PI) / 180
  const eastMeters = (longitude - nearestLongitude) * METERS_PER_DEGREE * Math.cos(latitudeRadians)
  const northMeters = (latitude - nearestLatitude) * METERS_PER_DEGREE
  return Math.hypot(eastMeters, northMeters)
}

/** An ISO timestamp in the form the manifest schema accepts (UTC, "Z"), or null. */
function toUtcIso(timestamp: string | undefined): string | null {
  if (!timestamp) return null
  const milliseconds = Date.parse(timestamp)
  return Number.isFinite(milliseconds) ? new Date(milliseconds).toISOString() : null
}

/**
 * One OpenAQ location as a station for the map, or null when it can't be drawn honestly:
 * no position, nothing measured, or a mobile sensor (a fixed ring would misplace it).
 */
export function toAirQualityStation(
  location: OpenAqLocation,
  studyArea: BoundingBox,
): AirQualityStation | null {
  const { latitude, longitude } = location.coordinates
  const lastMeasuredAt = toUtcIso(location.datetimeLast?.utc)
  if (location.isMobile || latitude === null || longitude === null || !lastMeasuredAt) {
    return null
  }
  // One entry per pollutant: a station can carry several sensors for the same one.
  const parametersByName = new Map(
    location.sensors
      .filter(({ parameter }) => AIR_POLLUTANT_PARAMETER_NAMES.has(parameter.name))
      .map(({ parameter }) => [
        parameter.name,
        {
          name: parameter.name,
          // OpenAQ says "NO₂ mass"; the unit (µg/m³) already says it's a mass.
          displayName: (parameter.displayName?.trim() || parameter.name).replace(/\s+mass$/i, ''),
          units: parameter.units,
        },
      ]),
  )
  const parameters = [...parametersByName.values()].filter((parameter) => parameter.units)
  if (parameters.length === 0) return null

  const position: [number, number] = [longitude, latitude]
  return {
    locationId: location.id,
    name: location.name?.trim() || `OpenAQ location ${location.id}`,
    locality: location.locality?.trim() || null,
    providerName: location.provider.name,
    ownerName: location.owner.name,
    isReferenceMonitor: location.isMonitor,
    position,
    distanceToStudyAreaMeters: Math.round(distanceToBoundingBoxMeters(position, studyArea)),
    parameters,
    firstMeasuredAt: toUtcIso(location.datetimeFirst?.utc),
    lastMeasuredAt,
    licences: (location.licenses ?? [])
      .filter((licence) => licence.name.trim() && licence.attribution.name.trim())
      .map((licence) => ({
        name: licence.name.trim(),
        attributionName: licence.attribution.name.trim(),
        attributionUrl: z.url().safeParse(licence.attribution.url).data ?? null,
      })),
    locationUrl: `${OPENAQ_API_URL}/locations/${location.id}`,
    readingSensorId:
      location.sensors.find(({ parameter }) => parameter.name === READING_PARAMETER_NAME)?.id ??
      null,
    // Filled per image by buildAirQualityManifest, once the hours are fetched.
    readingsBySceneId: {},
  }
}

/**
 * The manifest for these locations: fixed stations that reported within the active window,
 * nearest first, plus counts of the mobile and silent ones left out, and each station's
 * reading for every image the map can show.
 */
export function buildAirQualityManifest(
  locations: readonly OpenAqLocation[],
  {
    generatedAt,
    studyArea,
    readingImages,
    hoursByDay,
  }: {
    generatedAt: Date
    studyArea: BoundingBox
    readingImages: readonly ReadingImage[]
    hoursByDay: SensorHoursByDay
  },
): AirQualityManifest {
  const activeSince = generatedAt.getTime() - STATION_ACTIVE_WITHIN_DAYS * MILLISECONDS_PER_DAY
  const fixedLocations = locations.filter((location) => !location.isMobile)
  const stations = fixedLocations
    .map((location) => toAirQualityStation(location, studyArea))
    .filter((station): station is AirQualityStation => station !== null)
  const activeStations = stations.filter(
    (station) => Date.parse(station.lastMeasuredAt) >= activeSince,
  )
  return airQualityManifestSchema.parse({
    generatedAt: generatedAt.toISOString(),
    apiUrl: OPENAQ_API_URL,
    searchBbox: roundBoundingBox(expandBoundingBox(studyArea, STATION_SEARCH_MARGIN_METERS)),
    searchMarginMeters: STATION_SEARCH_MARGIN_METERS,
    assumedReachMeters: ASSUMED_REACH_METERS,
    activeWithinDays: STATION_ACTIVE_WITHIN_DAYS,
    inactiveStationCount: fixedLocations.length - activeStations.length,
    mobileStationCount: locations.length - fixedLocations.length,
    readingImages,
    stations: activeStations
      .toSorted(
        (first, second) => first.distanceToStudyAreaMeters - second.distanceToStudyAreaMeters,
      )
      .map((station) => ({
        ...station,
        readingsBySceneId: Object.fromEntries(
          readingImages.map((image) => [
            image.sceneId,
            pickReadingForImage(station, image, hoursByDay),
          ]),
        ),
      })),
  })
}

function roundBoundingBox([west, south, east, north]: BoundingBox): BoundingBox {
  const factor = 10 ** BBOX_DECIMALS
  const round = (coordinate: number) => Math.round(coordinate * factor) / factor
  return [round(west), round(south), round(east), round(north)]
}

/** Every OpenAQ location in the box (bbox order: west, south, east, north), page by page. */
async function fetchOpenAqLocations(
  apiKey: string,
  searchBbox: BoundingBox,
): Promise<OpenAqLocation[]> {
  const locations: OpenAqLocation[] = []
  for (let pageNumber = 1; pageNumber <= MAX_LOCATION_PAGES; pageNumber++) {
    const pageUrl = new URL(`${OPENAQ_API_URL}/locations`)
    pageUrl.searchParams.set('bbox', searchBbox.join(','))
    pageUrl.searchParams.set('limit', String(LOCATIONS_PAGE_SIZE))
    pageUrl.searchParams.set('page', String(pageNumber))
    const response = await fetch(pageUrl, { headers: { 'X-API-Key': apiKey } })
    if (!response.ok) {
      // 401: bad key; 422: bad query; 429: rate limit (60 a minute, 2,000 an hour).
      throw new Error(`OpenAQ locations request failed: ${response.status} ${response.statusText}`)
    }
    const page = locationsPageSchema.parse(await response.json())
    locations.push(...page.results)
    if (page.results.length < LOCATIONS_PAGE_SIZE) return locations
  }
  throw new Error(`OpenAQ returned more than ${MAX_LOCATION_PAGES} full pages; narrow the search`)
}

const waitFor = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

/** A sensor's hourly values for one UTC day, keeping only hours that start inside it. */
async function fetchSensorDayHours(
  apiKey: string,
  sensorId: number,
  utcDay: string,
): Promise<SensorHour[]> {
  const dayStartsAt = Date.parse(`${utcDay}T00:00:00Z`)
  const dayEndsAt = dayStartsAt + MILLISECONDS_PER_DAY
  const hoursUrl = new URL(`${OPENAQ_API_URL}/sensors/${sensorId}/hours`)
  hoursUrl.searchParams.set('datetime_from', new Date(dayStartsAt).toISOString())
  hoursUrl.searchParams.set('datetime_to', new Date(dayEndsAt).toISOString())
  hoursUrl.searchParams.set('limit', String(HOURS_PAGE_SIZE))
  const response = await fetch(hoursUrl, { headers: { 'X-API-Key': apiKey } })
  if (!response.ok) {
    throw new Error(
      `OpenAQ hours request failed for sensor ${sensorId} on ${utcDay}: ${response.status}`,
    )
  }
  const page = hoursPageSchema.parse(await response.json())
  return page.results.flatMap((hour) => {
    const hourStartsAt = toUtcIso(hour.period.datetimeFrom.utc)
    const hourEndsAt = toUtcIso(hour.period.datetimeTo.utc)
    // The window's ends may be inclusive (the docs don't say), so drop hours from other days.
    if (hour.value === null || !hourStartsAt || !hourEndsAt) return []
    const startsAt = Date.parse(hourStartsAt)
    return startsAt >= dayStartsAt && startsAt < dayEndsAt
      ? [{ value: hour.value, hourStartsAt, hourEndsAt }]
      : []
  })
}

/**
 * Fetches the stations around the study area, then each one's PM2.5 hours for every image's
 * day (one request a second), and writes data/openaq-stations.json.
 */
export async function writeOpenAqStations(
  apiKey: string,
  readingImages: readonly ReadingImage[],
): Promise<AirQualityManifest> {
  const generatedAt = new Date()
  const searchBbox = roundBoundingBox(expandBoundingBox(DEMO_BBOX, STATION_SEARCH_MARGIN_METERS))
  const locations = await fetchOpenAqLocations(apiKey, searchBbox)
  // A first pass finds the stations (and their PM2.5 sensors) the hours are needed for.
  const stationsOnly = buildAirQualityManifest(locations, {
    generatedAt,
    studyArea: DEMO_BBOX,
    readingImages: [],
    hoursByDay: new Map(),
  })
  const sensorIds = stationsOnly.stations.flatMap((station) =>
    station.readingSensorId === null ? [] : [station.readingSensorId],
  )
  const utcDays = [...new Set(readingImages.map((image) => utcDayOf(image.acquiredAt)))]
  const hoursByDay = new Map<string, SensorHour[]>()
  for (const sensorId of sensorIds) {
    for (const utcDay of utcDays) {
      await waitFor(REQUEST_SPACING_MS)
      hoursByDay.set(
        sensorDayKey(sensorId, utcDay),
        await fetchSensorDayHours(apiKey, sensorId, utcDay),
      )
    }
  }
  const manifest = buildAirQualityManifest(locations, {
    generatedAt,
    studyArea: DEMO_BBOX,
    readingImages,
    hoursByDay,
  })
  await writeFile(OPENAQ_STATIONS_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
  return manifest
}

/** The images in the committed scene manifests, for a run without re-picking scenes. */
async function readReadingImagesFromDisk(): Promise<ReadingImage[]> {
  const sceneManifest = sceneManifestSchema.parse(
    JSON.parse(await readFile(SCENE_MANIFEST_PATH, 'utf8')),
  )
  const landsatManifest = landsatManifestSchema.parse(
    JSON.parse(await readFile(LANDSAT_MANIFEST_PATH, 'utf8')),
  )
  return readingImagesFromManifests(sceneManifest, landsatManifest)
}

/** One summary line per run, for the terminal. */
export function describeAirQualityManifest(manifest: AirQualityManifest): string {
  const insideCount = manifest.stations.filter(
    (station) => station.distanceToStudyAreaMeters === 0,
  ).length
  const perImage = manifest.readingImages.map((image) => {
    const reportedCount = manifest.stations.filter(
      (station) => station.readingsBySceneId[image.sceneId]?.status === 'reported',
    ).length
    return `${utcDayOf(image.acquiredAt)} ${reportedCount}/${manifest.stations.length}`
  })
  return (
    `data:openaq: wrote ${manifest.stations.length} active stations (${insideCount} inside the ` +
    `study area; left out ${manifest.inactiveStationCount} silent for ${manifest.activeWithinDays}+ ` +
    `days and ${manifest.mobileStationCount} mobile) to data/openaq-stations.json; reported ` +
    `PM2.5 per image: ${perImage.join(', ')}`
  )
}

// `pnpm data:openaq`: refresh the stations and readings without re-picking scenes.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifest = await writeOpenAqStations(
    requireOpenAqApiKey(),
    await readReadingImagesFromDisk(),
  )
  console.info(describeAirQualityManifest(manifest))
  for (const station of manifest.stations) {
    const readings = manifest.readingImages.map((image) => {
      const reading = station.readingsBySceneId[image.sceneId]
      return reading?.status === 'reported'
        ? `${utcDayOf(image.acquiredAt)} ${reading.value.toFixed(1)} (${reading.hourStartsAt.slice(11, 16)})`
        : `${utcDayOf(image.acquiredAt)} ${reading?.status ?? '?'}`
    })
    console.info(`  ${station.name.padEnd(36)} ${readings.join('  ')}`)
  }
}
