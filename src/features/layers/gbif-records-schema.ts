import { z } from 'zod'
import { STUDY_GRID_CELL_METERS } from '../../lib/study-grid.ts'

// Shared by scripts/gbif-records.ts (writes data/gbif-records.json) and the app (reads it).
// Keep this file free of '@/' imports (relative ones are fine) so the Node script can load it.

/** The side of a square the records are counted in: the study grid's, shared with air quality. */
export const GBIF_CELL_METERS = STUDY_GRID_CELL_METERS

// The grid maths lives in the shared study grid; re-exported for the GBIF code that uses it.
export { cellBounds, cellOf, gridSize } from '../../lib/study-grid.ts'

/** The window is centred on each image's date: this many days either side. */
export const GBIF_WINDOW_HALF_DAYS = 15

/** Only records of people looking; specimens, inventories and machines are left out. */
export const GBIF_BASIS_OF_RECORD = 'HUMAN_OBSERVATION'

/**
 * Berlin's street and park tree register. It lists the trees the city plants and maintains,
 * along its streets, so it says nothing about where people look; it is left off the map.
 */
export const BERLIN_TREE_REGISTER_DATASET_KEY = 'c16570d5-882f-4626-9511-3e8c0b288b08'

/** The licences GBIF records carry, in the card's order; "other" catches anything unexpected. */
export const gbifLicences = ['CC0_1_0', 'CC_BY_4_0', 'CC_BY_NC_4_0', 'other'] as const
export type GbifLicence = (typeof gbifLicences)[number]

/** How many species a square's card names before "+ N more". */
export const GBIF_CELL_SPECIES_SHOWN = 4

/** A square of the grid with at least one record, and what was recorded in it. */
export const gbifCellSchema = z.object({
  column: z.number().int().nonnegative(),
  row: z.number().int().nonnegative(),
  recordCount: z.number().int().positive(),
  /** Records stating a location uncertainty no larger than the square. */
  preciseRecordCount: z.number().int().nonnegative(),
  /** The most-recorded species, most records first: [scientific name, records]. */
  topSpecies: z.array(z.tuple([z.string().min(1), z.number().int().positive()])),
  /** Further distinct species recorded here, beyond those listed. */
  otherSpeciesCount: z.number().int().nonnegative(),
  /** Records not identified to species (a genus, a family, or no name). */
  unidentifiedCount: z.number().int().nonnegative(),
  recordCountByDatasetKey: z.record(z.string(), z.number().int().positive()),
})

/** The records in the 30-day window around one image the map can show. */
export const gbifWindowSchema = z.object({
  sceneId: z.string().min(1),
  /** Inclusive UTC days, "2026-07-24" to "2026-08-23"; the last is never after the fetch day. */
  firstDay: z.iso.date(),
  lastDay: z.iso.date(),
  recordCount: z.number().int().nonnegative(),
  /** Records stating a location uncertainty no larger than one square. */
  preciseRecordCount: z.number().int().nonnegative(),
  /** Records stating no uncertainty at all. */
  unknownUncertaintyCount: z.number().int().nonnegative(),
  cells: z.array(gbifCellSchema),
  recordCountByDatasetKey: z.record(z.string(), z.number().int().positive()),
  recordCountByLicence: z.record(z.enum(gbifLicences), z.number().int().nonnegative()),
})

/** A dataset that contributed records, with the default citation GBIF gives for it. */
export const gbifDatasetSchema = z.object({
  datasetKey: z.string().min(1),
  title: z.string().min(1),
  citation: z.string().min(1),
  licence: z.enum(gbifLicences),
  pageUrl: z.url(),
})

/** The build-time snapshot of GBIF records around each image, binned into squares. */
export const gbifManifestSchema = z.object({
  generatedAt: z.iso.datetime(),
  apiUrl: z.url(),
  /** [west, south, east, north]: the study area the grid covers. */
  studyArea: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  cellMeters: z.number().positive(),
  columnCount: z.number().int().positive(),
  rowCount: z.number().int().positive(),
  basisOfRecord: z.string().min(1),
  windowHalfDays: z.number().int().positive(),
  windows: z.array(gbifWindowSchema),
  /** Every dataset that contributed to any window, most records first. */
  datasets: z.array(gbifDatasetSchema),
  /** All years, same filters: the context for one window's count. */
  allYearsRecordCount: z.number().int().nonnegative(),
  /** This year so far against last year: records keep arriving after the fact. */
  publishingDelay: z.object({
    currentYear: z.number().int(),
    currentYearCount: z.number().int().nonnegative(),
    previousYear: z.number().int(),
    previousYearCount: z.number().int().nonnegative(),
  }),
  /** The tree register, counted (all years) so its absence from the map is stated. */
  excludedTreeRegister: z.object({
    datasetKey: z.string().min(1),
    title: z.string().min(1),
    recordCount: z.number().int().nonnegative(),
    pageUrl: z.url(),
  }),
})

export type GbifCell = z.infer<typeof gbifCellSchema>
export type GbifWindow = z.infer<typeof gbifWindowSchema>
export type GbifDataset = z.infer<typeof gbifDatasetSchema>
export type GbifManifest = z.infer<typeof gbifManifestSchema>

/** A licence URL as one of the three GBIF uses (anything else is "other"). */
export function licenceFromUrl(licenceUrl: string | null | undefined): GbifLicence {
  const url = (licenceUrl ?? '').toLowerCase()
  if (url.includes('by-nc')) return 'CC_BY_NC_4_0'
  if (url.includes('publicdomain/zero') || url.includes('cc0')) return 'CC0_1_0'
  if (url.includes('/by/')) return 'CC_BY_4_0'
  return 'other'
}
