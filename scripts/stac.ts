import { z } from 'zod'

/** A reflectance band asset: its COG and how stored integers map to reflectance. */
const reflectanceBandAssetSchema = z.object({
  href: z.url(),
  'raster:bands': z
    .array(z.object({ scale: z.number(), offset: z.number(), nodata: z.number() }))
    .min(1),
})

export type ReflectanceBandAsset = z.infer<typeof reflectanceBandAssetSchema>

/** The subset of a Sentinel-2 L2A STAC item we rely on. Anything missing fails loudly. */
const stacItemSchema = z.object({
  id: z.string().min(1),
  geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))),
  }),
  properties: z.object({
    datetime: z.iso.datetime(),
    platform: z.string().min(1),
    'eo:cloud_cover': z.number().min(0).max(100),
  }),
  assets: z.object({
    red: reflectanceBandAssetSchema,
    green: reflectanceBandAssetSchema,
    blue: reflectanceBandAssetSchema,
    scl: z.object({ href: z.url() }),
  }),
  links: z.array(z.object({ rel: z.string(), href: z.url() })),
})

export type StacItem = z.infer<typeof stacItemSchema>

const nextPageLinkSchema = z.object({
  rel: z.literal('next'),
  href: z.url(),
  method: z.literal('POST').optional(),
  body: z.record(z.string(), z.unknown()).optional(),
})

const searchPageSchema = z.object({
  features: z.array(stacItemSchema),
  numberMatched: z.number().int().optional(),
  links: z.array(z.object({ rel: z.string() }).loose()),
})

/** Stops runaway paging if the API keeps returning `next` links. */
const MAX_SEARCH_PAGES = 10

/** POSTs a STAC search and follows `next` links until every page is read. */
export async function searchAllStacItems(
  searchUrl: string,
  searchBody: Record<string, unknown>,
): Promise<StacItem[]> {
  const items: StacItem[] = []
  let pageUrl: string | undefined = searchUrl
  let pageBody: Record<string, unknown> = searchBody

  for (let pageNumber = 1; pageUrl && pageNumber <= MAX_SEARCH_PAGES; pageNumber++) {
    const response = await fetch(pageUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pageBody),
    })
    if (!response.ok) {
      throw new Error(`STAC search failed: ${response.status} ${response.statusText} (${pageUrl})`)
    }
    const searchPage = searchPageSchema.parse(await response.json())
    items.push(...searchPage.features)

    const nextLink = searchPage.links
      .map((link) => nextPageLinkSchema.safeParse(link))
      .find((parsedLink) => parsedLink.success)?.data
    pageUrl = nextLink?.href
    pageBody = nextLink?.body ?? pageBody
  }

  return items
}

/**
 * The reflectance encoding shared by the red, green and blue bands. Throws if they differ,
 * because one colour stretch is applied to all three.
 */
export function getSharedReflectanceEncoding(item: StacItem): {
  scale: number
  offset: number
  nodata: number
} {
  const [redBand, greenBand, blueBand] = [item.assets.red, item.assets.green, item.assets.blue].map(
    (bandAsset) => bandAsset['raster:bands'][0],
  )
  if (!redBand || !greenBand || !blueBand) {
    throw new Error(`STAC item ${item.id} is missing raster:bands on a colour band`)
  }
  const bandsMatch = [greenBand, blueBand].every(
    (band) =>
      band.scale === redBand.scale &&
      band.offset === redBand.offset &&
      band.nodata === redBand.nodata,
  )
  if (!bandsMatch) {
    throw new Error(`STAC item ${item.id} has different scale/offset/nodata across RGB bands`)
  }
  return { scale: redBand.scale, offset: redBand.offset, nodata: redBand.nodata }
}

/** The item's own URL (its `self` link), used to cite the exact record. */
export function getStacItemSelfUrl(item: StacItem): string {
  const selfLink = item.links.find((link) => link.rel === 'self')
  if (!selfLink) {
    throw new Error(`STAC item ${item.id} has no self link`)
  }
  return selfLink.href
}
