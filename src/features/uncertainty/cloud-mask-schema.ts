import { z } from 'zod'

// Shared by scripts/fetch-data.ts (writes data/cloud-masks/*.json) and the app (reads them).
// Keep this file free of '@/' imports so the Node script can load it.

/**
 * What a masked pixel is, from the scene's own quality band. Ordered by precedence: when a
 * Landsat pixel carries several flags, the first one in this list wins.
 * - no-data: no usable measurement (outside the image, saturated or defective).
 * - cloud: confidently cloud.
 * - cirrus: thin, high cloud.
 * - shadow: cloud shadow; the ground is there but too dark to read.
 * - cloud-uncertain: the band itself only says "possibly cloud" (Sentinel-2 SCL 8,
 *   Landsat dilated cloud).
 * - unclassified: the band couldn't classify the pixel at all (Sentinel-2 SCL 7). Not cloud,
 *   so never counted in cloud %.
 * The last two are "Uncertain: the quality band isn't sure", drawn with the LowConfidence
 * dots, not the NoData hatch. Codes are list positions, so new categories go at the end.
 */
export const maskCategories = [
  'no-data',
  'cloud',
  'cirrus',
  'shadow',
  'cloud-uncertain',
  'unclassified',
] as const

export const maskCategorySchema = z.enum(maskCategories)

export type MaskCategory = z.infer<typeof maskCategorySchema>

/** Categories drawn with the NoData hatch ("not observed"). */
export const NO_DATA_GRAMMAR_CATEGORIES: readonly MaskCategory[] = [
  'no-data',
  'cloud',
  'cirrus',
  'shadow',
]

/** Categories drawn with the LowConfidence dots ("uncertain: the quality band isn't sure"). */
export const UNCERTAIN_GRAMMAR_CATEGORIES: readonly MaskCategory[] = [
  'cloud-uncertain',
  'unclassified',
]

const positionSchema = z.tuple([z.number(), z.number()])

/** One rectangle of same-category pixels, with corners on the real pixel edges. */
export const cloudMaskFeatureSchema = z.object({
  type: z.literal('Feature'),
  properties: z.object({ category: maskCategorySchema }),
  geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(positionSchema)),
  }),
})

/** data/cloud-masks/<sceneId>.json: where the scene doesn't show the ground, and why. */
export const cloudMaskSchema = z.object({
  type: z.literal('FeatureCollection'),
  /** The quality band it was read from, for citation. */
  sourceUrl: z.url(),
  /** Pixel size of that band in metres (Sentinel-2 SCL 20, Landsat QA_PIXEL 30). */
  pixelMeters: z.number().positive(),
  features: z.array(cloudMaskFeatureSchema),
})

export type CloudMask = z.infer<typeof cloudMaskSchema>
export type CloudMaskFeature = z.infer<typeof cloudMaskFeatureSchema>
