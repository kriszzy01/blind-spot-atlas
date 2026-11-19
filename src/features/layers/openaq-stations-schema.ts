import { z } from 'zod'

// Shared by scripts/openaq-stations.ts (writes data/openaq-stations.json) and the app (reads
// it). Keep this file free of '@/' imports so the Node script can load it.

/**
 * The radius drawn around each station: our simplification, not a sensor property. How far a
 * station's readings represent depends on its type and surroundings; the data card says so.
 */
export const ASSUMED_REACH_METERS = 1000

/** How far beyond the study area the build-time search looks for stations. */
export const STATION_SEARCH_MARGIN_METERS = 2000

/** Stations with no reading in this many days before the snapshot are counted, not drawn. */
export const STATION_ACTIVE_WITHIN_DAYS = 365

/** One pollutant a station measures, as OpenAQ names it (e.g. "pm25", "PM2.5", "µg/m³"). */
export const airQualityParameterSchema = z.object({
  name: z.string().min(1),
  displayName: z.string().min(1),
  units: z.string().min(1),
})

/** A licence OpenAQ lists for a station's data, with the attribution it asks for. */
export const stationLicenceSchema = z.object({
  name: z.string().min(1),
  attributionName: z.string().min(1),
  attributionUrl: z.url().nullable(),
})

/** The pollutant every reading is in: all stations near the study area measure it. */
export const READING_PARAMETER_NAME = 'pm25'

/**
 * What a station did around one image the map can show. "reported": its hourly PM2.5 nearest
 * the image's pass that day (the hour runs from hourStartsAt to hourEndsAt, UTC). "silent": it
 * was running but sent no PM2.5 that day, a gap tied to the date. "not-running-yet": its first
 * reading came after the image. "not-measured": it has no PM2.5 sensor.
 */
export const stationReadingSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('reported'),
    value: z.number(),
    units: z.string().min(1),
    hourStartsAt: z.iso.datetime(),
    hourEndsAt: z.iso.datetime(),
  }),
  z.object({ status: z.literal('silent') }),
  z.object({ status: z.literal('not-running-yet') }),
  z.object({ status: z.literal('not-measured') }),
])

/** An image the map can show, whose moment the readings are matched to. */
export const readingImageSchema = z.object({
  sceneId: z.string().min(1),
  acquiredAt: z.iso.datetime(),
})

/** One fixed air-quality station near the study area, from OpenAQ's v3 locations. */
export const airQualityStationSchema = z.object({
  locationId: z.number().int().positive(),
  name: z.string().min(1),
  locality: z.string().nullable(),
  providerName: z.string().min(1),
  ownerName: z.string().min(1),
  /** OpenAQ's isMonitor: a reference-grade monitor (true) or a low-cost sensor (false). */
  isReferenceMonitor: z.boolean(),
  /** [longitude, latitude] in WGS84. */
  position: z.tuple([z.number(), z.number()]),
  /** Straight-line distance to the study area's edge; 0 inside it. */
  distanceToStudyAreaMeters: z.number().nonnegative(),
  parameters: z.array(airQualityParameterSchema).min(1),
  firstMeasuredAt: z.iso.datetime().nullable(),
  lastMeasuredAt: z.iso.datetime(),
  licences: z.array(stationLicenceSchema),
  /** The location's record in the OpenAQ API, cited by the data card. */
  locationUrl: z.url(),
  /** The PM2.5 sensor whose hourly values are the readings; null when it has none. */
  readingSensorId: z.number().int().positive().nullable(),
  /** What it did around each image the map can show, keyed by scene id. */
  readingsBySceneId: z.record(z.string(), stationReadingSchema),
})

/** The build-time snapshot of stations in and around the study area. */
export const airQualityManifestSchema = z.object({
  generatedAt: z.iso.datetime(),
  apiUrl: z.url(),
  /** [west, south, east, north]: the study area grown by searchMarginMeters. */
  searchBbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  searchMarginMeters: z.number().positive(),
  assumedReachMeters: z.number().positive(),
  activeWithinDays: z.number().int().positive(),
  /** Found in the search box but silent for activeWithinDays: counted so the gap stays visible. */
  inactiveStationCount: z.number().int().nonnegative(),
  /** Mobile sensors move, so a fixed ring would misplace them; counted, not drawn. */
  mobileStationCount: z.number().int().nonnegative(),
  /** Every image the map can show (Sentinel-2 scenes and their Landsat partners). */
  readingImages: z.array(readingImageSchema),
  /** Nearest first. Empty is a valid finding: no station reports near here. */
  stations: z.array(airQualityStationSchema),
})

export type StationReading = z.infer<typeof stationReadingSchema>
export type ReadingImage = z.infer<typeof readingImageSchema>
export type AirQualityParameter = z.infer<typeof airQualityParameterSchema>
export type AirQualityStation = z.infer<typeof airQualityStationSchema>
export type AirQualityManifest = z.infer<typeof airQualityManifestSchema>
