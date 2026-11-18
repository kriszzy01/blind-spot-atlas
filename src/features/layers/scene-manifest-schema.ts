import { z } from 'zod'

// Shared by scripts/fetch-data.ts (writes data/scenes.json) and the app (reads it).
// Keep this file free of '@/' imports so the Node script can load it.

/**
 * Curatorial thresholds used by scripts/select-scenes.ts and quoted in the UI, so the
 * explanation on each scene card can never drift from the rule that picked it.
 * Choices, not sensor properties.
 */
export const MAX_USABLE_AREA_CLOUD_PERCENT = 80
export const PARTLY_CLOUDY_AREA_CLOUD_PERCENT = { min: 20, max: 60 } as const
/** The "clear pair" is the clearest Sentinel-2 + Landsat pair taken at most this far apart. */
export const MAX_CLEAR_PAIR_GAP_DAYS = 1
/** Other Sentinel-2 scenes get their nearest Landsat scene as a partner, up to this gap. */
export const MAX_LANDSAT_PARTNER_GAP_DAYS = 30

/** Why a scene was picked. Shown to people, so the curation is visible. */
export const sceneSelectionReasons = [
  'most-recent',
  'clearest',
  'partly-cloudy',
  'clear-pair',
] as const

export const sceneSelectionReasonSchema = z.enum(sceneSelectionReasons)

export type SceneSelectionReason = z.infer<typeof sceneSelectionReasonSchema>

/**
 * How stored integers become surface reflectance: reflectance = value × scale + offset.
 * Read from each band's STAC `raster:bands` metadata, so the colour stretch never assumes
 * a processing baseline.
 */
export const reflectanceEncodingSchema = z.object({
  scale: z.number().positive(),
  offset: z.number(),
  /** Stored value meaning "no data" (outside the image). */
  nodata: z.number(),
})

export type ReflectanceEncoding = z.infer<typeof reflectanceEncodingSchema>

/**
 * What a scene's own quality band says about the demo area itself (not the whole tile),
 * as a share of the area's pixels. Computed at build time by scripts/quality-mask.ts.
 */
export const areaCoverSchema = z.object({
  /** Cloud + thin cirrus (Sentinel-2 also counts medium-probability cloud). */
  cloudPercent: z.number().min(0).max(100),
  /** Cloud shadow: the ground is there but too dark to read. */
  shadowPercent: z.number().min(0).max(100),
  /** Flagged by the band as only possibly cloud (Sentinel-2 SCL 8, Landsat dilated cloud). */
  lowConfidencePercent: z.number().min(0).max(100),
  /** Pixels the band couldn't classify (Sentinel-2 SCL 7). Uncertain, but not cloud. */
  unclassifiedPercent: z.number().min(0).max(100),
  /** No usable data (outside the image, or saturated/defective pixels). */
  noDataPercent: z.number().min(0).max(100),
})

export type AreaCover = z.infer<typeof areaCoverSchema>

/** One Sentinel-2 L2A scene: metadata and links to its COGs. Pixels stay at the source. */
export const sentinel2SceneSchema = z.object({
  sceneId: z.string().min(1),
  selectionReason: sceneSelectionReasonSchema,
  platform: z.string().min(1),
  acquiredAt: z.iso.datetime(),
  /** Cloud cover for the whole ~110 km MGRS tile, from the scene metadata. Not the demo area. */
  tileCloudCoverPercent: z.number().min(0).max(100),
  /** Cloud, shadow and no-data over the demo area, from the scene classification band. */
  areaCover: areaCoverSchema,
  /** The 10 m red, green and blue bands (B04, B03, B02), drawn as one true-colour image. */
  bandUrls: z.object({ red: z.url(), green: z.url(), blue: z.url() }),
  /** Shared by the three bands; the fetcher refuses scenes where they differ. */
  reflectanceEncoding: reflectanceEncodingSchema,
  sceneClassificationUrl: z.url(),
  stacItemUrl: z.url(),
})

export type Sentinel2Scene = z.infer<typeof sentinel2SceneSchema>

const boundingBoxSchema = z.tuple([z.number(), z.number(), z.number(), z.number()])

/** data/scenes.json: the scenes chosen at build time, plus how they were chosen. */
export const sceneManifestSchema = z
  .object({
    generatedAt: z.iso.datetime(),
    stacApiUrl: z.url(),
    collection: z.string().min(1),
    mgrsTile: z.string().min(1),
    searchBbox: boundingBoxSchema,
    searchPeriod: z.object({ start: z.iso.datetime(), end: z.iso.datetime() }),
    /** Scenes of this tile in the period, before any filtering. */
    scenesFound: z.number().int().nonnegative(),
    /** Scenes whose image footprint covers the whole demo area. */
    scenesCoveringArea: z.number().int().nonnegative(),
    medianTileCloudCoverPercent: z.number().min(0).max(100),
    /** Median cloud over the demo area itself, across every pass that covers it. */
    medianAreaCloudPercent: z.number().min(0).max(100),
    defaultSceneId: z.string().min(1),
    sentinel2Scenes: z.array(sentinel2SceneSchema).min(1),
  })
  .refine(
    (manifest) =>
      manifest.sentinel2Scenes.some((scene) => scene.sceneId === manifest.defaultSceneId),
    { message: 'defaultSceneId must match one of sentinel2Scenes', path: ['defaultSceneId'] },
  )

export type SceneManifest = z.infer<typeof sceneManifestSchema>
