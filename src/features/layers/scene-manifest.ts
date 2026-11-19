import { z } from 'zod'
import { type Sentinel2Scene, sceneManifestSchema } from '@/features/layers/scene-manifest-schema'
import sceneManifestJson from '../../../data/scenes.json'

/** The build-time scene manifest (data/scenes.json), validated once when the app loads. */
export const sceneManifest = sceneManifestSchema.parse(sceneManifestJson)

const sentinel2SceneIds = new Set(sceneManifest.sentinel2Scenes.map((scene) => scene.sceneId))

/** Returns the scene with this id, or the manifest's default scene. */
export function findSentinel2Scene(sceneId: string | undefined): Sentinel2Scene {
  const matchingScene = sceneManifest.sentinel2Scenes.find((scene) => scene.sceneId === sceneId)
  const defaultScene = sceneManifest.sentinel2Scenes.find(
    (scene) => scene.sceneId === sceneManifest.defaultSceneId,
  )
  // The schema guarantees the default exists; the first scene is a type-level fallback.
  const fallbackScene = defaultScene ?? sceneManifest.sentinel2Scenes[0]
  if (!fallbackScene) {
    throw new Error('Scene manifest has no Sentinel-2 scenes')
  }
  return matchingScene ?? fallbackScene
}

const imagerySources = ['sentinel2', 'landsat'] as const

/** Layer URL search params. Unknown scene ids and malformed values become undefined. */
export const layerSearchSchema = z.object({
  /** Absent means visible; only `false` is written to the URL. */
  sentinel2: z.boolean().optional().catch(undefined),
  scene: z
    .string()
    .refine((sceneId) => sentinel2SceneIds.has(sceneId))
    .optional()
    .catch(undefined),
  /** Which sensor draws the imagery. Absent means Sentinel-2. */
  imagery: z.enum(imagerySources).optional().catch(undefined),
  /** The Blind spots view. Absent means off; only `true` is written to the URL. */
  blindSpots: z.boolean().optional().catch(undefined),
  /** The OpenAQ air-quality stations. Absent means off; only `true` is written to the URL. */
  airQuality: z.boolean().optional().catch(undefined),
  /** The GBIF wildlife records. Absent means off; only `true` is written to the URL. */
  gbif: z.boolean().optional().catch(undefined),
})

/** The imagery sensors the two-option control switches between. */
export type ImagerySource = (typeof imagerySources)[number]

export type LayerSearch = z.infer<typeof layerSearchSchema>
