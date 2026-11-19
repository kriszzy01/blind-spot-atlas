import {
  cellBounds,
  type GbifCell,
  type GbifLicence,
  type GbifManifest,
  type GbifWindow,
  gbifManifestSchema,
} from '@/features/layers/gbif-records-schema'
import { formatSceneDate } from '@/features/layers/scene-format'
import gbifManifestJson from '../../../data/gbif-records.json'

/** The build-time GBIF snapshot (data/gbif-records.json), validated once at load. */
export const gbifManifest = gbifManifestSchema.parse(gbifManifestJson)

/** How the card and legend name each licence. */
export const gbifLicenceLabels: Record<GbifLicence, string> = {
  CC0_1_0: 'CC0',
  CC_BY_4_0: 'CC BY 4.0',
  CC_BY_NC_4_0: 'CC BY-NC 4.0',
  other: 'other licences',
}

/**
 * The records window around this image, or an empty one when the snapshot has none for it
 * (data fetched before the scene was picked): nothing is known, so nothing is drawn.
 */
export function gbifWindowFor(manifest: GbifManifest, sceneId: string): GbifWindow {
  return (
    manifest.windows.find((window) => window.sceneId === sceneId) ?? {
      sceneId,
      firstDay: '',
      lastDay: '',
      recordCount: 0,
      preciseRecordCount: 0,
      unknownUncertaintyCount: 0,
      cells: [],
      recordCountByDatasetKey: {},
      recordCountByLicence: { CC0_1_0: 0, CC_BY_4_0: 0, CC_BY_NC_4_0: 0, other: 0 },
    }
  )
}

/** How many squares the study area is cut into. */
export function gbifSquareCount(manifest: GbifManifest): number {
  return manifest.columnCount * manifest.rowCount
}

/**
 * The whole-number share of the study area's squares holding a record in the window. The card
 * and legend both use it, so "2% hold a record" and "98% no records" add up.
 */
export function squaresWithRecordsPercent(manifest: GbifManifest, window: GbifWindow): number {
  return Math.round((window.cells.length / gbifSquareCount(manifest)) * 100)
}

/** "1,394": counts read better grouped. */
export function formatCount(count: number): string {
  return count.toLocaleString('en-GB')
}

/** "24 Jul – 23 Aug 2026": the window's days, never split across lines. */
export function formatWindowDays(window: GbifWindow): string {
  if (!window.firstDay) return 'no window'
  const first = formatSceneDate(`${window.firstDay}T12:00:00Z`)
  const last = formatSceneDate(`${window.lastDay}T12:00:00Z`)
  // "24 Jul 2026" → "24 Jul" when both ends share the year.
  const firstShown = first.slice(-4) === last.slice(-4) ? first.slice(0, -5) : first
  return `${firstShown} – ${last}`
}

/** Whether the window stopped at the fetch day, short of 15 days after the image. */
export function isWindowCutShort(manifest: GbifManifest, window: GbifWindow, acquiredAt: string) {
  if (!window.lastDay) return false
  const imageDay = Date.parse(`${acquiredAt.slice(0, 10)}T00:00:00Z`)
  const fullLastDay = imageDay + manifest.windowHalfDays * 24 * 60 * 60 * 1000
  return Date.parse(`${window.lastDay}T00:00:00Z`) < fullLastDay
}

/** "394 records within 15 days of 08 Aug 2026, in 201 of 1,394 squares", or the absence. */
export function describeGbifWindow(
  manifest: GbifManifest,
  window: GbifWindow,
  acquiredAt: string,
): string {
  const date = formatSceneDate(acquiredAt)
  const squares = `${formatCount(window.cells.length)} of ${formatCount(gbifSquareCount(manifest))} squares`
  if (window.recordCount === 0) {
    return `No records within ${manifest.windowHalfDays} days of ${date}`
  }
  return `${formatCount(window.recordCount)} ${window.recordCount === 1 ? 'record' : 'records'} within ${manifest.windowHalfDays} days of ${date}, in ${squares}`
}

/** A square's one number id, row by row from the south-west corner (used as the map feature id). */
export function squareIndexOf(manifest: GbifManifest, cell: Pick<GbifCell, 'column' | 'row'>) {
  return cell.row * manifest.columnCount + cell.column
}

export function squareAt(window: GbifWindow, manifest: GbifManifest, squareIndex: number) {
  return window.cells.find((cell) => squareIndexOf(manifest, cell) === squareIndex) ?? null
}

/** The square's middle, [longitude, latitude], for its card and tooltip to hang from. */
export function squareCentre(manifest: GbifManifest, cell: GbifCell): [number, number] {
  const [west, south, east, north] = cellBounds(
    cell.column,
    cell.row,
    manifest.studyArea,
    manifest.cellMeters,
  )
  return [(west + east) / 2, (south + north) / 2]
}

/** Where in the study area the square sits, in thirds: "north-west", "middle", "south". */
export function squareCompassLabel(manifest: GbifManifest, cell: GbifCell): string {
  const third = (index: number, count: number) => Math.min(2, Math.floor((index / count) * 3))
  const northSouth = ['south', '', 'north'][third(cell.row, manifest.rowCount)]
  const westEast = ['west', '', 'east'][third(cell.column, manifest.columnCount)]
  if (!northSouth && !westEast) return 'middle'
  return [northSouth, westEast].filter(Boolean).join('-')
}

/** The squares with the most records in the window, most first (ties: south-west first). */
export function busiestSquares(window: GbifWindow, count: number): GbifCell[] {
  return window.cells
    .toSorted(
      (first, second) =>
        second.recordCount - first.recordCount ||
        first.row - second.row ||
        first.column - second.column,
    )
    .slice(0, count)
}

/** "iNaturalist (8), Observation.org (4)": the datasets behind a square, most records first. */
export function describeSquareDatasets(manifest: GbifManifest, cell: GbifCell): string {
  return Object.entries(cell.recordCountByDatasetKey)
    .toSorted((first, second) => second[1] - first[1])
    .map(([datasetKey, count]) => {
      const title = manifest.datasets.find((dataset) => dataset.datasetKey === datasetKey)?.title
      return `${title ?? 'another dataset'} (${formatCount(count)})`
    })
    .join(', ')
}

/** "12 records", "1 record". */
export function formatRecordCount(count: number): string {
  return `${formatCount(count)} ${count === 1 ? 'record' : 'records'}`
}

/** The closing line of every square's card: absence of records is not absence of wildlife. */
export const NO_RECORD_IS_NOT_ABSENCE = "No record doesn't mean absent: it means nobody logged it."

/** The credit for the map: GBIF.org with the access date (the datasets are on the card). */
export function gbifCredit(manifest: GbifManifest): string {
  return `Wildlife records: GBIF.org (accessed ${formatSceneDate(manifest.generatedAt)})`
}
