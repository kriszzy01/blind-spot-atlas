import { z } from 'zod'

// Shared by scripts/pixel-grid.ts (writes data/pixel-grid-sentinel2.json) and the app (reads
// it). Keep this file free of '@/' imports so the Node script can load it.

const positionSchema = z.tuple([z.number(), z.number()])

/**
 * The real edges of Sentinel-2's 10 m pixels over the study area: one straight line per pixel
 * edge, read from the bands' own grid (UTM origin and pixel size in the STAC item), projected
 * to longitude/latitude and clipped to the study area. The map draws it past finest detail.
 */
export const pixelGridSchema = z.object({
  type: z.literal('Feature'),
  properties: z.object({
    /** The projected grid the lines come from, for citation and checks. */
    epsg: z.number().int(),
    originX: z.number(),
    originY: z.number(),
    pixelMeters: z.number().positive(),
    /** The STAC items whose 10 m bands share this grid. */
    sourceUrls: z.array(z.url()).min(1),
  }),
  geometry: z.object({
    type: z.literal('MultiLineString'),
    coordinates: z.array(z.tuple([positionSchema, positionSchema])),
  }),
})

export type PixelGrid = z.infer<typeof pixelGridSchema>
