import {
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

/** The credit for the map: GBIF.org with the access date (the datasets are on the card). */
export function gbifCredit(manifest: GbifManifest): string {
  return `Wildlife records: GBIF.org (accessed ${formatSceneDate(manifest.generatedAt)})`
}
