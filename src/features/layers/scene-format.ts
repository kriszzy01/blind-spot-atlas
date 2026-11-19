import {
  type AreaCover,
  MAX_CLEAR_PAIR_GAP_DAYS,
  MAX_USABLE_AREA_CLOUD_PERCENT,
  PARTLY_CLOUDY_AREA_CLOUD_PERCENT,
  type SceneSelectionReason,
} from '@/features/layers/scene-manifest-schema'

const sceneDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const sceneTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})

/**
 * en-GB writes September as "Sept", unlike every other month's three letters. Dates read
 * more evenly as "Sep", so every scene date and timeline month goes through this.
 */
export function shortenSeptember(formatted: string): string {
  return formatted.replace(/\bSept\b/, 'Sep')
}

/** "2026-08-27T10:16:27Z" → "27 Aug 2026" (UTC, so every visitor sees the same date). */
export function formatSceneDate(acquiredAt: string): string {
  return shortenSeptember(sceneDateFormatter.format(new Date(acquiredAt)))
}

const sceneDayMonthFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
})

/** "2026-08-27T10:16:27Z" → "27 Aug", for the scenes timeline (the year is on its axis). */
export function formatSceneDayMonth(acquiredAt: string): string {
  return shortenSeptember(sceneDayMonthFormatter.format(new Date(acquiredAt)))
}

/** Which quality band the cover was read from; they count "possible" cloud differently. */
export type CloudSensor = 'sentinel2' | 'landsat'

export interface CloudSplit {
  /** Certain + possible: the headline figure, rounded. */
  totalPercent: number
  /** Cloud the band is sure of (drawn hatched), rounded so the two parts add up. */
  certainPercent: number
  /** Cloud the band is unsure of (drawn dotted), rounded. */
  possiblePercent: number
}

/**
 * One definition of "cloud %" for both sensors: certain (hatched on the map) plus possible
 * (dotted). Sentinel-2's stored figure already counts its medium-probability cloud (SCL 8);
 * Landsat's leaves out dilated cloud (QA_PIXEL bit 1), so it is added here. The headline and
 * the possible share are rounded; certain is the rest, so "22% = 11% + 11%" always adds up.
 */
export function splitCloudCover(areaCover: AreaCover, sensor: CloudSensor): CloudSplit {
  const possibleExact = areaCover.lowConfidencePercent
  const certainExact =
    sensor === 'sentinel2'
      ? Math.max(0, areaCover.cloudPercent - possibleExact)
      : areaCover.cloudPercent
  const totalPercent = Math.round(certainExact + possibleExact)
  const possiblePercent = Math.min(totalPercent, Math.round(possibleExact))
  return { totalPercent, certainPercent: totalPercent - possiblePercent, possiblePercent }
}

/** Past this many days an image is stale: its age is styled with the StaleData grammar. */
export const STALE_IMAGE_AFTER_DAYS = 30

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * An image's age, counted in whole days from `now`: "Today", "1 day old", "102 days old".
 * Days, not months, so a 31-day-old image never hides behind "1 month".
 */
export function describeImageAge(
  acquiredAt: string,
  now: Date = new Date(),
): { label: string; isStale: boolean } {
  const ageDays = Math.max(
    0,
    Math.floor((now.getTime() - Date.parse(acquiredAt)) / MILLISECONDS_PER_DAY),
  )
  return {
    label: ageDays === 0 ? 'Today' : `${ageDays} ${ageDays === 1 ? 'day' : 'days'} old`,
    isStale: ageDays > STALE_IMAGE_AFTER_DAYS,
  }
}

/** "22% cloud · 37% shadow", or just "0% cloud" when there is no shadow. */
export function describeAreaCover(areaCover: AreaCover, sensor: CloudSensor): string {
  const roundedShadowPercent = Math.round(areaCover.shadowPercent)
  return `${splitCloudCover(areaCover, sensor).totalPercent}% cloud${roundedShadowPercent > 0 ? ` · ${roundedShadowPercent}% shadow` : ''}`
}

/** en-CA formats as year-month-day, which sorts and suits file names. */
const fileDateFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'UTC',
})

/** A Date → "2026-11-18" (UTC, like the other dates), for file names. */
export function formatFileDate(date: Date): string {
  return fileDateFormatter.format(date)
}

/** "2026-08-27T10:16:27Z" → "10:16 UTC". */
export function formatSceneTime(acquiredAt: string): string {
  return `${sceneTimeFormatter.format(new Date(acquiredAt))} UTC`
}

/** "sentinel-2a" → "Sentinel-2A"; "landsat-9" → "Landsat 9". */
export function formatPlatform(platform: string): string {
  return platform
    .replace(/^sentinel-(\d)([a-z])$/i, (_match, satelliteNumber, unitLetter) => {
      return `Sentinel-${satelliteNumber}${String(unitLetter).toUpperCase()}`
    })
    .replace(/^landsat-(\d+)$/i, (_match, satelliteNumber) => `Landsat ${satelliteNumber}`)
}

const MINUTES_PER_DAY = 24 * 60

/**
 * A signed gap in days, in words: -0.01 → "14 min earlier", -12.01 → "12 days earlier",
 * 2.99 → "3 days later". Negative means the second image was taken earlier.
 */
export function formatTimeGap(gapDays: number): string {
  const direction = gapDays < 0 ? 'earlier' : 'later'
  const gapMinutes = Math.round(Math.abs(gapDays) * MINUTES_PER_DAY)
  if (gapMinutes < 60) {
    return `${gapMinutes} min ${direction}`
  }
  if (gapMinutes < MINUTES_PER_DAY) {
    return `${Math.round(gapMinutes / 60)} h ${direction}`
  }
  const gapWholeDays = Math.round(Math.abs(gapDays))
  return `${gapWholeDays} ${gapWholeDays === 1 ? 'day' : 'days'} ${direction}`
}

export const selectionReasonLabels: Record<SceneSelectionReason, string> = {
  'most-recent': 'Most recent',
  clearest: 'Clearest',
  'partly-cloudy': 'Partly cloudy',
  // Every scene has a Landsat pair; this one's is the clearest and closest in time.
  'clear-pair': 'Clearest pair',
}

/**
 * One line per selection reason, telling the truth about the curation (see
 * scripts/select-scenes.ts): "most-recent" is the newest pass under the cloud threshold,
 * "clearest" the lowest cloud cover, "partly-cloudy" kept to show what a gap looks like.
 */
export const selectionReasonExplanations: Record<SceneSelectionReason, string> = {
  // Short, but each keeps its rule's numbers: curation is shown as curation.
  // Numbers stay with their units (non-breaking spaces), so "30 m" never splits across lines.
  'most-recent': `Newest pass with at most ${MAX_USABLE_AREA_CLOUD_PERCENT}%\u00a0cloud here.`,
  clearest: 'Least cloud here in the last 12\u00a0months.',
  'partly-cloudy': `Picked for ${PARTLY_CLOUDY_AREA_CLOUD_PERCENT.min}–${PARTLY_CLOUDY_AREA_CLOUD_PERCENT.max}%\u00a0cloud here, to show what a gap looks like.`,
  'clear-pair': `Clearest pair taken within ${MAX_CLEAR_PAIR_GAP_DAYS === 1 ? 'a\u00a0day' : `${MAX_CLEAR_PAIR_GAP_DAYS}\u00a0days`}, for comparing 10\u00a0m and 30\u00a0m.`,
}
