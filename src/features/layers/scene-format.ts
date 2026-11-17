import {
  MAX_USABLE_TILE_CLOUD_PERCENT,
  PARTLY_CLOUDY_TILE_CLOUD_PERCENT,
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

/** "2026-08-27T10:16:27Z" → "27 Aug 2026" (UTC, so every visitor sees the same date). */
export function formatSceneDate(acquiredAt: string): string {
  return sceneDateFormatter.format(new Date(acquiredAt))
}

/** "2026-08-27T10:16:27Z" → "10:16 UTC". */
export function formatSceneTime(acquiredAt: string): string {
  return `${sceneTimeFormatter.format(new Date(acquiredAt))} UTC`
}

/** "sentinel-2a" → "Sentinel-2A". */
export function formatPlatform(platform: string): string {
  return platform.replace(/^sentinel-(\d)([a-z])$/i, (_match, satelliteNumber, unitLetter) => {
    return `Sentinel-${satelliteNumber}${String(unitLetter).toUpperCase()}`
  })
}

export const selectionReasonLabels: Record<SceneSelectionReason, string> = {
  'most-recent': 'Most recent',
  clearest: 'Clearest',
  'partly-cloudy': 'Partly cloudy',
}

/**
 * One line per selection reason, telling the truth about the curation (see
 * scripts/select-scenes.ts): "most-recent" is the newest pass under the cloud threshold,
 * "clearest" the lowest cloud cover, "partly-cloudy" kept to show what a gap looks like.
 */
export const selectionReasonExplanations: Record<SceneSelectionReason, string> = {
  'most-recent': `Newest pass at or below ${MAX_USABLE_TILE_CLOUD_PERCENT}% tile cloud — freshness first.`,
  clearest: 'Lowest tile cloud in the last 12 months — clarity first.',
  'partly-cloudy': `Kept for its clouds (${PARTLY_CLOUDY_TILE_CLOUD_PERCENT.min}–${PARTLY_CLOUDY_TILE_CLOUD_PERCENT.max}% tile cloud): they show what a gap looks like.`,
}
