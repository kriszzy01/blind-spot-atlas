import { z } from 'zod'
import { areaCoverSchema, reflectanceEncodingSchema } from './scene-manifest-schema.ts'

// Shared by scripts/fetch-data.ts (writes data/landsat-scenes.json) and the app (reads it).
// Keep this file free of '@/' imports so the Node script can load it.

/**
 * One Landsat 8/9 Collection 2 Level-2 scene. Band URLs are stored unsigned: Planetary
 * Computer needs a short-lived SAS token, which the browser fetches and appends at runtime.
 */
export const landsatSceneSchema = z.object({
  sceneId: z.string().min(1),
  platform: z.string().min(1),
  acquiredAt: z.iso.datetime(),
  /** Cloud cover for the whole ~185 km scene, from the scene metadata. Not the demo area. */
  sceneCloudCoverPercent: z.number().min(0).max(100),
  /** Cloud, shadow and no-data over the demo area, from the pixel quality band. */
  areaCover: areaCoverSchema,
  /** Landsat's Worldwide Reference System path and row, e.g. "193" / "023". */
  wrsPath: z.string().min(1),
  wrsRow: z.string().min(1),
  /** The 30 m red, green and blue surface-reflectance bands (SR_B4, SR_B3, SR_B2). */
  bandUrls: z.object({ red: z.url(), green: z.url(), blue: z.url() }),
  reflectanceEncoding: reflectanceEncodingSchema,
  /** Pixel quality bits (clouds, shadow, snow), kept for Step 5's cloud mask. */
  qaPixelUrl: z.url(),
  stacItemUrl: z.url(),
})

export type LandsatScene = z.infer<typeof landsatSceneSchema>

/** Which Landsat scene each Sentinel-2 scene is compared with, and how far apart they are. */
export const landsatPairingSchema = z.object({
  sentinel2SceneId: z.string().min(1),
  landsatSceneId: z.string().min(1),
  /** Landsat time minus Sentinel-2 time, in days (negative: Landsat was earlier). */
  gapDays: z.number(),
})

export type LandsatPairing = z.infer<typeof landsatPairingSchema>

/** data/landsat-scenes.json: Landsat partners for the Sentinel-2 scenes, plus provenance. */
export const landsatManifestSchema = z
  .object({
    generatedAt: z.iso.datetime(),
    stacApiUrl: z.url(),
    collection: z.string().min(1),
    /** Where the browser fetches the anonymous, short-lived SAS token for this collection. */
    tokenUrl: z.url(),
    searchPeriod: z.object({ start: z.iso.datetime(), end: z.iso.datetime() }),
    /** Landsat 8/9 scenes touching the demo area in the period, before any filtering. */
    scenesFound: z.number().int().nonnegative(),
    /** Tier 1 scenes whose footprint covers the whole demo area, one per pass. */
    scenesCoveringArea: z.number().int().nonnegative(),
    landsatScenes: z.array(landsatSceneSchema),
    pairings: z.array(landsatPairingSchema),
  })
  .refine(
    (manifest) =>
      manifest.pairings.every((pairing) =>
        manifest.landsatScenes.some((scene) => scene.sceneId === pairing.landsatSceneId),
      ),
    { message: 'Every pairing must name a Landsat scene in landsatScenes', path: ['pairings'] },
  )

export type LandsatManifest = z.infer<typeof landsatManifestSchema>
