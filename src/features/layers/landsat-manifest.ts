import {
  type LandsatPairing,
  type LandsatScene,
  landsatManifestSchema,
} from '@/features/layers/landsat-manifest-schema'
import landsatManifestJson from '../../../data/landsat-scenes.json'

/** The build-time Landsat manifest (data/landsat-scenes.json), validated once on load. */
export const landsatManifest = landsatManifestSchema.parse(landsatManifestJson)

export interface LandsatPartner {
  scene: LandsatScene
  pairing: LandsatPairing
}

/** The Landsat scene paired with a Sentinel-2 scene, or null when none was close enough. */
export function findLandsatPartner(sentinel2SceneId: string): LandsatPartner | null {
  const pairing = landsatManifest.pairings.find(
    (candidate) => candidate.sentinel2SceneId === sentinel2SceneId,
  )
  const scene = landsatManifest.landsatScenes.find(
    (candidate) => candidate.sceneId === pairing?.landsatSceneId,
  )
  return pairing && scene ? { scene, pairing } : null
}
