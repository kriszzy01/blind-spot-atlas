/**
 * GBIF records of people observing wildlife in the study area, in a 30-day window centred on
 * each image the map can show, counted into 100 m squares.
 *
 * Uses GBIF's occurrence search (no key), filtered to human observations with coordinates and
 * no geospatial issue. For every window it keeps the squares with records, how many records
 * state a location uncertainty within one square, and the counts by dataset and licence. It
 * also records the context the card needs: all-years records, this year against last (records
 * keep arriving after the fact), the excluded tree register, and each contributing dataset's
 * default citation. Writes data/gbif-records.json.
 *
 * Run on its own with `pnpm data:gbif` (reads the images from data/scenes.json and
 * data/landsat-scenes.json); `pnpm data:fetch` also runs it after picking the scenes.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { type BoundingBox, DEMO_BBOX } from '../src/app/config.ts'
import {
  BERLIN_TREE_REGISTER_DATASET_KEY,
  cellOf,
  GBIF_BASIS_OF_RECORD,
  GBIF_CELL_METERS,
  GBIF_CELL_SPECIES_SHOWN,
  GBIF_WINDOW_HALF_DAYS,
  type GbifCell,
  type GbifDataset,
  type GbifLicence,
  type GbifManifest,
  type GbifWindow,
  gbifLicences,
  gbifManifestSchema,
  gridSize,
  licenceFromUrl,
} from '../src/features/layers/gbif-records-schema.ts'
import { landsatManifestSchema } from '../src/features/layers/landsat-manifest-schema.ts'
import type { ReadingImage } from '../src/features/layers/openaq-stations-schema.ts'
import { sceneManifestSchema } from '../src/features/layers/scene-manifest-schema.ts'
import { readingImagesFromManifests, utcDayOf } from './openaq-stations.ts'

export const GBIF_RECORDS_PATH = new URL('../data/gbif-records.json', import.meta.url)
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)
const LANDSAT_MANIFEST_PATH = new URL('../data/landsat-scenes.json', import.meta.url)
const GBIF_API_URL = 'https://api.gbif.org/v1'
/** GBIF's page size limit for occurrence search. */
const SEARCH_PAGE_SIZE = 300
/** GBIF asks clients to be gentle; a short pause between requests keeps this one so. */
const REQUEST_SPACING_MS = 250
/** A generic client name: no personal details go to outside services. */
const USER_AGENT = 'blind-spot-atlas-build'
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

const occurrenceSchema = z.object({
  decimalLatitude: z.number(),
  decimalLongitude: z.number(),
  coordinateUncertaintyInMeters: z.number().nullish(),
  datasetKey: z.string(),
  license: z.string().nullish(),
  /** The species' scientific name; absent when the record isn't identified to species. */
  species: z.string().nullish(),
})
const searchPageSchema = z.object({
  count: z.number().int(),
  endOfRecords: z.boolean(),
  results: z.array(occurrenceSchema),
})
const facetPageSchema = z.object({
  count: z.number().int(),
  facets: z
    .array(
      z.object({
        field: z.string(),
        counts: z.array(z.object({ name: z.string(), count: z.number().int() })),
      }),
    )
    .optional(),
})
const datasetSchema = z.object({
  key: z.string(),
  title: z.string(),
  license: z.string().nullish(),
  citation: z.object({ text: z.string() }).nullish(),
})

export type GbifOccurrence = z.infer<typeof occurrenceSchema>

/** The study area as the WKT polygon GBIF's `geometry` filter takes (counter-clockwise). */
export function studyAreaPolygon([west, south, east, north]: BoundingBox): string {
  return `POLYGON((${west} ${south},${east} ${south},${east} ${north},${west} ${north},${west} ${south}))`
}

/** The inclusive UTC days centred on an image's date: 15 either side. */
export function windowAround(
  acquiredAt: string,
  fetchedAt: Date,
  halfDays = GBIF_WINDOW_HALF_DAYS,
) {
  const imageDay = Date.parse(`${utcDayOf(acquiredAt)}T00:00:00Z`)
  const centredLastDay = imageDay + halfDays * MILLISECONDS_PER_DAY
  // Days after the fetch haven't happened: the window stops at the fetch day (the card says so).
  const fetchDay = Date.parse(`${fetchedAt.toISOString().slice(0, 10)}T00:00:00Z`)
  return {
    firstDay: new Date(imageDay - halfDays * MILLISECONDS_PER_DAY).toISOString().slice(0, 10),
    lastDay: new Date(Math.min(centredLastDay, fetchDay)).toISOString().slice(0, 10),
  }
}

/**
 * What was recorded in one square: its record count, how many state a precise location, the
 * most-recorded species (by scientific name) with a count of the rest, the records not
 * identified to species, and the datasets they came from.
 */
export function summariseCell(
  column: number,
  row: number,
  occurrences: readonly GbifOccurrence[],
  cellMeters = GBIF_CELL_METERS,
): GbifCell {
  const recordsBySpecies = new Map<string, number>()
  const recordCountByDatasetKey: Record<string, number> = {}
  let preciseRecordCount = 0
  let unidentifiedCount = 0
  for (const occurrence of occurrences) {
    const uncertainty = occurrence.coordinateUncertaintyInMeters
    if (uncertainty !== null && uncertainty !== undefined && uncertainty <= cellMeters) {
      preciseRecordCount++
    }
    const species = occurrence.species?.trim()
    if (species) recordsBySpecies.set(species, (recordsBySpecies.get(species) ?? 0) + 1)
    else unidentifiedCount++
    recordCountByDatasetKey[occurrence.datasetKey] =
      (recordCountByDatasetKey[occurrence.datasetKey] ?? 0) + 1
  }
  // Most records first; ties alphabetical, so the order doesn't change between builds.
  const speciesByRecords = [...recordsBySpecies].toSorted(
    (first, second) => second[1] - first[1] || first[0].localeCompare(second[0]),
  )
  return {
    column,
    row,
    recordCount: occurrences.length,
    preciseRecordCount,
    topSpecies: speciesByRecords.slice(0, GBIF_CELL_SPECIES_SHOWN),
    otherSpeciesCount: Math.max(0, speciesByRecords.length - GBIF_CELL_SPECIES_SHOWN),
    unidentifiedCount,
    recordCountByDatasetKey,
  }
}

/**
 * One window's summary: the squares with records (and how many in each), how many records
 * state a location uncertainty within a square or none at all, and counts by dataset and
 * licence. Records outside the study area (none, given the filter) are skipped.
 */
export function summariseWindow(
  sceneId: string,
  days: { firstDay: string; lastDay: string },
  occurrences: readonly GbifOccurrence[],
  studyArea: BoundingBox = DEMO_BBOX,
  cellMeters = GBIF_CELL_METERS,
): GbifWindow {
  const occurrencesByCell = new Map<string, GbifOccurrence[]>()
  const recordCountByDatasetKey: Record<string, number> = {}
  const recordCountByLicence = Object.fromEntries(
    gbifLicences.map((licence) => [licence, 0]),
  ) as Record<GbifLicence, number>
  let recordCount = 0
  let preciseRecordCount = 0
  let unknownUncertaintyCount = 0
  for (const occurrence of occurrences) {
    const cell = cellOf(
      [occurrence.decimalLongitude, occurrence.decimalLatitude],
      studyArea,
      cellMeters,
    )
    if (!cell) continue
    recordCount++
    const cellKey = cell.join(',')
    occurrencesByCell.set(cellKey, [...(occurrencesByCell.get(cellKey) ?? []), occurrence])
    const uncertainty = occurrence.coordinateUncertaintyInMeters
    if (uncertainty === null || uncertainty === undefined) unknownUncertaintyCount++
    else if (uncertainty <= cellMeters) preciseRecordCount++
    recordCountByDatasetKey[occurrence.datasetKey] =
      (recordCountByDatasetKey[occurrence.datasetKey] ?? 0) + 1
    recordCountByLicence[licenceFromUrl(occurrence.license)]++
  }
  const cells = [...occurrencesByCell].map(([cellKey, cellOccurrences]) => {
    const [column = 0, row = 0] = cellKey.split(',').map(Number)
    return summariseCell(column, row, cellOccurrences, cellMeters)
  })
  return {
    sceneId,
    ...days,
    recordCount,
    preciseRecordCount,
    unknownUncertaintyCount,
    cells: cells.toSorted(
      (first, second) => first.row - second.row || first.column - second.column,
    ),
    recordCountByDatasetKey,
    recordCountByLicence,
  }
}

const waitFor = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

async function fetchGbifJson(path: string, searchParams: Record<string, string>): Promise<unknown> {
  await waitFor(REQUEST_SPACING_MS)
  const url = new URL(`${GBIF_API_URL}${path}`)
  for (const [name, value] of Object.entries(searchParams)) url.searchParams.set(name, value)
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!response.ok) throw new Error(`GBIF request failed: ${response.status} (${url})`)
  return response.json()
}

/** The filters every query shares: the study area, people's observations, usable coordinates. */
function baseFilters(studyArea: BoundingBox): Record<string, string> {
  return {
    geometry: studyAreaPolygon(studyArea),
    hasCoordinate: 'true',
    hasGeospatialIssue: 'false',
    basisOfRecord: GBIF_BASIS_OF_RECORD,
  }
}

/** Every observation in the window, page by page. */
async function fetchWindowOccurrences(
  studyArea: BoundingBox,
  days: { firstDay: string; lastDay: string },
): Promise<GbifOccurrence[]> {
  const occurrences: GbifOccurrence[] = []
  for (let offset = 0; ; offset += SEARCH_PAGE_SIZE) {
    const page = searchPageSchema.parse(
      await fetchGbifJson('/occurrence/search', {
        ...baseFilters(studyArea),
        eventDate: `${days.firstDay},${days.lastDay}`,
        limit: String(SEARCH_PAGE_SIZE),
        offset: String(offset),
      }),
    )
    occurrences.push(...page.results)
    if (page.endOfRecords || page.results.length === 0) return occurrences
  }
}

async function countRecords(filters: Record<string, string>): Promise<number> {
  return facetPageSchema.parse(
    await fetchGbifJson('/occurrence/search', { ...filters, limit: '0' }),
  ).count
}

async function fetchDataset(datasetKey: string): Promise<GbifDataset> {
  const dataset = datasetSchema.parse(await fetchGbifJson(`/dataset/${datasetKey}`, {}))
  return {
    datasetKey,
    title: dataset.title,
    // GBIF's default citation for the dataset; it ends "accessed via GBIF.org on <date>".
    citation: dataset.citation?.text ?? `${dataset.title}. Accessed via GBIF.org.`,
    licence: licenceFromUrl(dataset.license),
    pageUrl: `https://www.gbif.org/dataset/${datasetKey}`,
  }
}

/** Fetches every window and the card's context, and writes data/gbif-records.json. */
export async function writeGbifRecords(
  readingImages: readonly ReadingImage[],
  studyArea: BoundingBox = DEMO_BBOX,
): Promise<GbifManifest> {
  const generatedAt = new Date()
  const windows: GbifWindow[] = []
  for (const image of readingImages) {
    const days = windowAround(image.acquiredAt, generatedAt)
    windows.push(
      summariseWindow(
        image.sceneId,
        days,
        await fetchWindowOccurrences(studyArea, days),
        studyArea,
      ),
    )
  }
  const recordsByDataset = new Map<string, number>()
  for (const window of windows) {
    for (const [datasetKey, count] of Object.entries(window.recordCountByDatasetKey)) {
      recordsByDataset.set(datasetKey, (recordsByDataset.get(datasetKey) ?? 0) + count)
    }
  }
  const datasets: GbifDataset[] = []
  for (const [datasetKey] of [...recordsByDataset].toSorted(
    (first, second) => second[1] - first[1],
  )) {
    datasets.push(await fetchDataset(datasetKey))
  }
  const currentYear = generatedAt.getUTCFullYear()
  const treeRegister = await fetchDataset(BERLIN_TREE_REGISTER_DATASET_KEY)
  const manifest = gbifManifestSchema.parse({
    generatedAt: generatedAt.toISOString(),
    apiUrl: GBIF_API_URL,
    studyArea,
    cellMeters: GBIF_CELL_METERS,
    ...gridSize(studyArea, GBIF_CELL_METERS),
    basisOfRecord: GBIF_BASIS_OF_RECORD,
    windowHalfDays: GBIF_WINDOW_HALF_DAYS,
    windows,
    datasets,
    allYearsRecordCount: await countRecords(baseFilters(studyArea)),
    publishingDelay: {
      currentYear,
      currentYearCount: await countRecords({
        ...baseFilters(studyArea),
        year: String(currentYear),
      }),
      previousYear: currentYear - 1,
      previousYearCount: await countRecords({
        ...baseFilters(studyArea),
        year: String(currentYear - 1),
      }),
    },
    excludedTreeRegister: {
      datasetKey: BERLIN_TREE_REGISTER_DATASET_KEY,
      title: treeRegister.title,
      // The register is filed as living specimens, so count it without the observation filter.
      recordCount: await countRecords({
        geometry: studyAreaPolygon(studyArea),
        datasetKey: BERLIN_TREE_REGISTER_DATASET_KEY,
      }),
      pageUrl: treeRegister.pageUrl,
    },
  })
  await writeFile(GBIF_RECORDS_PATH, `${JSON.stringify(manifest)}\n`)
  return manifest
}

/** One summary line per window, for the terminal. */
export function describeGbifManifest(manifest: GbifManifest): string {
  const perWindow = manifest.windows.map(
    (window) =>
      `${window.firstDay}…${window.lastDay} ${window.recordCount} records in ${window.cells.length} squares`,
  )
  return (
    `data:gbif: wrote ${manifest.windows.length} windows to data/gbif-records.json ` +
    `(${manifest.datasets.length} datasets; ${manifest.allYearsRecordCount} observations all years; ` +
    `${manifest.publishingDelay.currentYear}: ${manifest.publishingDelay.currentYearCount}, ` +
    `${manifest.publishingDelay.previousYear}: ${manifest.publishingDelay.previousYearCount}; ` +
    `tree register left out: ${manifest.excludedTreeRegister.recordCount})\n  ${perWindow.join('\n  ')}`
  )
}

// `pnpm data:gbif`: refresh the records without re-picking scenes.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sceneManifest = sceneManifestSchema.parse(
    JSON.parse(await readFile(SCENE_MANIFEST_PATH, 'utf8')),
  )
  const landsatManifest = landsatManifestSchema.parse(
    JSON.parse(await readFile(LANDSAT_MANIFEST_PATH, 'utf8')),
  )
  const manifest = await writeGbifRecords(
    readingImagesFromManifests(sceneManifest, landsatManifest),
  )
  console.info(describeGbifManifest(manifest))
}
