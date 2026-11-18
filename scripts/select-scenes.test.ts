import { describe, expect, it } from 'vitest'
import { type CandidateScene, chooseDefaultSceneId, median, selectScenes } from './select-scenes.ts'

function makeCandidate(sceneId: string, acquiredAt: string, tileCloudCoverPercent: number) {
  return {
    sceneId,
    platform: 'sentinel-2a',
    acquiredAt,
    tileCloudCoverPercent,
    // Selection ranks by cloud over the demo area; tests use the same figure for both.
    areaCover: {
      cloudPercent: tileCloudCoverPercent,
      shadowPercent: 0,
      lowConfidencePercent: 0,
      unclassifiedPercent: 0,
      noDataPercent: 0,
    },
    bandUrls: {
      red: `https://example.org/${sceneId}/B04.tif`,
      green: `https://example.org/${sceneId}/B03.tif`,
      blue: `https://example.org/${sceneId}/B02.tif`,
    },
    reflectanceEncoding: { scale: 0.0001, offset: -0.1, nodata: 0 },
    sceneClassificationUrl: `https://example.org/${sceneId}/SCL.tif`,
    stacItemUrl: `https://example.org/items/${sceneId}`,
  } satisfies CandidateScene
}

describe('selectScenes', () => {
  it('picks most recent usable, clearest and partly cloudy, newest first', () => {
    const pickedScenes = selectScenes([
      makeCandidate('overcast-newest', '2026-11-16T10:00:00Z', 95),
      makeCandidate('recent-usable', '2026-11-10T10:00:00Z', 70),
      makeCandidate('partly-cloudy', '2026-10-03T10:00:00Z', 35),
      makeCandidate('clear', '2026-08-27T10:00:00Z', 0.5),
      makeCandidate('older-partly-cloudy', '2026-06-01T10:00:00Z', 40),
    ])

    expect(pickedScenes.map((scene) => [scene.sceneId, scene.selectionReason])).toEqual([
      ['recent-usable', 'most-recent'],
      ['partly-cloudy', 'partly-cloudy'],
      ['clear', 'clearest'],
    ])
  })

  it('never picks the same scene twice', () => {
    const pickedScenes = selectScenes([makeCandidate('only', '2026-11-10T10:00:00Z', 30)])

    expect(pickedScenes).toHaveLength(1)
    expect(pickedScenes[0]?.selectionReason).toBe('most-recent')
  })

  it('still offers the clearest scene when every scene is too cloudy to count as recent', () => {
    const pickedScenes = selectScenes([
      makeCandidate('cloudy-a', '2026-11-10T10:00:00Z', 90),
      makeCandidate('cloudy-b', '2026-10-10T10:00:00Z', 85),
    ])

    expect(pickedScenes.map((scene) => [scene.sceneId, scene.selectionReason])).toEqual([
      ['cloudy-b', 'clearest'],
    ])
    expect(chooseDefaultSceneId(pickedScenes)).toBe('cloudy-b')
  })
})

describe('median', () => {
  it('handles odd and even lengths', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})
