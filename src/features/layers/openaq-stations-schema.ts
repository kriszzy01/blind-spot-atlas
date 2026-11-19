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
  /** Nearest first. Empty is a valid finding: no station reports near here. */
  stations: z.array(airQualityStationSchema),
})

export type AirQualityParameter = z.infer<typeof airQualityParameterSchema>
export type AirQualityStation = z.infer<typeof airQualityStationSchema>
export type AirQualityManifest = z.infer<typeof airQualityManifestSchema>
