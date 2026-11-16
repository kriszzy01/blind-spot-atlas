import { describe, expect, it } from 'vitest'
import {
  findSentinel2Scene,
  layerSearchSchema,
  sceneManifest,
} from '@/features/layers/scene-manifest'
import { sceneManifestSchema } from '@/features/layers/scene-manifest-schema'

describe('committed scene manifest', () => {
  it('has scenes and a default that is one of them', () => {
    expect(sceneManifest.sentinel2Scenes.length).toBeGreaterThan(0)
    expect(findSentinel2Scene(undefined).sceneId).toBe(sceneManifest.defaultSceneId)
  })

  it('rejects a manifest whose default scene is missing', () => {
    const brokenManifest = { ...sceneManifest, defaultSceneId: 'not-a-scene' }

    expect(sceneManifestSchema.safeParse(brokenManifest).success).toBe(false)
  })
})

describe('findSentinel2Scene', () => {
  it('returns the named scene, or the default for an unknown id', () => {
    const [firstScene] = sceneManifest.sentinel2Scenes
    if (!firstScene) {
      throw new Error('Manifest has no scenes')
    }

    expect(findSentinel2Scene(firstScene.sceneId)).toBe(firstScene)
    expect(findSentinel2Scene('unknown').sceneId).toBe(sceneManifest.defaultSceneId)
  })
})

describe('layerSearchSchema', () => {
  it('drops unknown scene ids and non-boolean visibility', () => {
    expect(layerSearchSchema.parse({ scene: 'unknown', sentinel2: 'nope' })).toEqual({
      scene: undefined,
      sentinel2: undefined,
    })
  })

  it('keeps a known scene id and an explicit false', () => {
    const knownSceneId = sceneManifest.defaultSceneId

    expect(layerSearchSchema.parse({ scene: knownSceneId, sentinel2: false })).toEqual({
      scene: knownSceneId,
      sentinel2: false,
    })
  })
})
