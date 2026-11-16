import type { Sentinel2Scene } from '../src/features/layers/scene-manifest-schema.ts'

/** A scene that covers the demo area, before we decide whether to show it. */
export type CandidateScene = Omit<Sentinel2Scene, 'selectionReason'>

/**
 * Above this tile cloud cover a scene is unlikely to show anything useful, so it can't be
 * "most recent". A curatorial threshold, not a sensor property; the panel says so.
 */
export const MAX_USABLE_TILE_CLOUD_PERCENT = 80

/** Tile cloud range for the "partly cloudy" pick: enough cloud to show gaps, not a white-out. */
export const PARTLY_CLOUDY_TILE_CLOUD_PERCENT = { min: 20, max: 60 } as const

function byNewestFirst(firstScene: CandidateScene, secondScene: CandidateScene): number {
  return secondScene.acquiredAt.localeCompare(firstScene.acquiredAt)
}

/**
 * Picks up to three scenes: the most recent usable one, the clearest, and a recent partly
 * cloudy one. A scene is only picked once. Returns them newest first.
 */
export function selectScenes(candidates: readonly CandidateScene[]): Sentinel2Scene[] {
  const newestFirst = [...candidates].sort(byNewestFirst)
  const pickedScenes: Sentinel2Scene[] = []
  const isPicked = (candidate: CandidateScene) =>
    pickedScenes.some((pickedScene) => pickedScene.sceneId === candidate.sceneId)

  const mostRecentUsable = newestFirst.find(
    (candidate) => candidate.tileCloudCoverPercent <= MAX_USABLE_TILE_CLOUD_PERCENT,
  )
  if (mostRecentUsable) {
    pickedScenes.push({ ...mostRecentUsable, selectionReason: 'most-recent' })
  }

  // Newest first, so ties on cloud cover go to the more recent scene.
  const clearest = newestFirst.reduce<CandidateScene | undefined>(
    (clearestSoFar, candidate) =>
      !clearestSoFar || candidate.tileCloudCoverPercent < clearestSoFar.tileCloudCoverPercent
        ? candidate
        : clearestSoFar,
    undefined,
  )
  if (clearest && !isPicked(clearest)) {
    pickedScenes.push({ ...clearest, selectionReason: 'clearest' })
  }

  const recentPartlyCloudy = newestFirst.find(
    (candidate) =>
      !isPicked(candidate) &&
      candidate.tileCloudCoverPercent >= PARTLY_CLOUDY_TILE_CLOUD_PERCENT.min &&
      candidate.tileCloudCoverPercent <= PARTLY_CLOUDY_TILE_CLOUD_PERCENT.max,
  )
  if (recentPartlyCloudy) {
    pickedScenes.push({ ...recentPartlyCloudy, selectionReason: 'partly-cloudy' })
  }

  return pickedScenes.sort(byNewestFirst)
}

/** The scene shown when the URL names none: most recent if we have one, else the newest pick. */
export function chooseDefaultSceneId(pickedScenes: readonly Sentinel2Scene[]): string {
  const defaultScene =
    pickedScenes.find((scene) => scene.selectionReason === 'most-recent') ?? pickedScenes[0]
  if (!defaultScene) {
    throw new Error('No scenes were picked, so there is no default scene')
  }
  return defaultScene.sceneId
}

/** Median of a non-empty list; used to summarise how cloudy the tile usually is. */
export function median(values: readonly number[]): number {
  const sortedValues = [...values].sort((first, second) => first - second)
  const middleIndex = Math.floor(sortedValues.length / 2)
  const upperMiddle = sortedValues[middleIndex]
  const lowerMiddle = sortedValues[middleIndex - 1]
  if (upperMiddle === undefined) {
    throw new Error('Cannot take the median of an empty list')
  }
  return sortedValues.length % 2 === 1 || lowerMiddle === undefined
    ? upperMiddle
    : (lowerMiddle + upperMiddle) / 2
}
