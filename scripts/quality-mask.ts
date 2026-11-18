/**
 * Reads a scene's quality band (Sentinel-2 SCL or Landsat QA_PIXEL) over the demo area only,
 * and turns it into (a) cloud / shadow / no-data percentages for the area and (b) a mask of
 * same-category rectangles whose corners sit on the band's real pixel edges.
 *
 * Runs in Node at build time. Uses @cogeotiff/core for the header and tile bytes, Node's
 * zlib for DEFLATE, and proj4 for lon/lat <-> UTM. (@developmentseed/geotiff, used for
 * rendering, needs the browser's DOMParser and cannot run here.)
 */
import { inflateSync } from 'node:zlib'
import { Tiff, TiffTag } from '@cogeotiff/core'
import proj4 from 'proj4'
import type { AreaCover } from '../src/features/layers/scene-manifest-schema.ts'
import {
  type CloudMask,
  type CloudMaskFeature,
  type MaskCategory,
  maskCategories,
} from '../src/features/uncertainty/cloud-mask-schema.ts'

type BoundingBoxTuple = readonly [west: number, south: number, east: number, north: number]
type Position = [longitude: number, latitude: number]

// ---------------------------------------------------------------- classification

/**
 * Sentinel-2 L2A scene classification (SCL) values we mask. Class meanings checked on
 * 17 Nov 2026 against SentiWiki, Sentinel-2 processing, scene classification values
 * (https://sentiwiki.copernicus.eu/web/s2-processing).
 */
export function classifySentinel2Scl(sclValue: number): MaskCategory | null {
  switch (sclValue) {
    case 0: // no data
    case 1: // saturated or defective
      return 'no-data'
    case 9: // cloud, high probability
      return 'cloud'
    case 10: // thin cirrus
      return 'cirrus'
    case 3: // cloud shadow
      return 'shadow'
    case 8: // cloud, medium probability
      return 'cloud-uncertain'
    case 7: // unclassified: the classifier couldn't decide (not cloud)
      return 'unclassified'
    default:
      return null
  }
}

/**
 * Landsat Collection 2 QA_PIXEL bits we mask, checked on 17 Nov 2026 against USGS,
 * Landsat Collection 2 quality assessment bands
 * (https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands).
 * Bits 2–4 are the high-confidence flags; medium-confidence cloud (bits 8–9) is not masked yet. Several bits can be set; precedence follows
 * maskCategories: no-data, cloud, cirrus, shadow, then dilated cloud (cloud-uncertain).
 */
export const LANDSAT_QA_PIXEL_BITS = {
  fill: 0,
  dilatedCloud: 1,
  cirrus: 2,
  cloud: 3,
  cloudShadow: 4,
} as const

export function classifyLandsatQaPixel(qaValue: number): MaskCategory | null {
  const hasBit = (bit: number) => ((qaValue >> bit) & 1) === 1
  if (hasBit(LANDSAT_QA_PIXEL_BITS.fill)) return 'no-data'
  if (hasBit(LANDSAT_QA_PIXEL_BITS.cloud)) return 'cloud'
  if (hasBit(LANDSAT_QA_PIXEL_BITS.cirrus)) return 'cirrus'
  if (hasBit(LANDSAT_QA_PIXEL_BITS.cloudShadow)) return 'shadow'
  if (hasBit(LANDSAT_QA_PIXEL_BITS.dilatedCloud)) return 'cloud-uncertain'
  return null
}

// ---------------------------------------------------------------- summary

/** Grid codes: OUTSIDE_AREA for pixels whose centre is outside the demo area. */
export const OUTSIDE_AREA = -1
const CLEAR = 0
const categoryCode = (category: MaskCategory) => maskCategories.indexOf(category) + 1
const codeCategory = (code: number): MaskCategory | undefined => maskCategories[code - 1]

const roundToTenth = (value: number) => Math.round(value * 10) / 10

/**
 * Shares of the area's pixels. `countUncertainAsCloud` is true for Sentinel-2, where SCL 8
 * is itself a cloud class; Landsat's dilated cloud is only a buffer, so it isn't counted.
 */
export function summarizeAreaCover(
  grid: ArrayLike<number>,
  countUncertainAsCloud: boolean,
): AreaCover {
  const counts = new Map<number, number>()
  let areaPixels = 0
  for (let index = 0; index < grid.length; index++) {
    const code = grid[index] ?? OUTSIDE_AREA
    if (code === OUTSIDE_AREA) continue
    areaPixels++
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  const percentOf = (...categories: MaskCategory[]) =>
    areaPixels === 0
      ? 0
      : roundToTenth(
          (categories.reduce(
            (sum, category) => sum + (counts.get(categoryCode(category)) ?? 0),
            0,
          ) /
            areaPixels) *
            100,
        )
  return {
    cloudPercent: countUncertainAsCloud
      ? percentOf('cloud', 'cirrus', 'cloud-uncertain')
      : percentOf('cloud', 'cirrus'),
    shadowPercent: percentOf('shadow'),
    lowConfidencePercent: percentOf('cloud-uncertain'),
    unclassifiedPercent: percentOf('unclassified'),
    noDataPercent: percentOf('no-data'),
  }
}

// ---------------------------------------------------------------- mask rectangles

interface PixelRectangle {
  category: MaskCategory
  firstColumn: number
  lastColumn: number
  firstRow: number
  lastRow: number
}

/**
 * Merges masked pixels into rectangles: runs along each row, then identical runs in
 * consecutive rows. Exact (no simplification), so every edge is a real pixel edge.
 */
export function maskRectangles(
  grid: ArrayLike<number>,
  width: number,
  height: number,
): PixelRectangle[] {
  const finished: PixelRectangle[] = []
  let open = new Map<string, PixelRectangle>()

  for (let row = 0; row < height; row++) {
    const stillOpen = new Map<string, PixelRectangle>()
    let column = 0
    while (column < width) {
      const code = grid[row * width + column] ?? OUTSIDE_AREA
      const category = codeCategory(code)
      if (code <= CLEAR || category === undefined) {
        column++
        continue
      }
      const firstColumn = column
      while (column + 1 < width && grid[row * width + column + 1] === code) column++
      const key = `${firstColumn}:${column}:${code}`
      const continuing = open.get(key)
      if (continuing) {
        continuing.lastRow = row
        stillOpen.set(key, continuing)
        open.delete(key)
      } else {
        stillOpen.set(key, {
          category,
          firstColumn,
          lastColumn: column,
          firstRow: row,
          lastRow: row,
        })
      }
      column++
    }
    finished.push(...open.values())
    open = stillOpen
  }
  finished.push(...open.values())
  return finished
}

// ---------------------------------------------------------------- TIFF decoding

/** TIFF predictor 2: each sample was stored as the difference from the one to its left. */
export function undoHorizontalPredictor(
  samples: Uint8Array | Uint16Array,
  width: number,
  height: number,
): void {
  const maxValue = samples instanceof Uint8Array ? 0xff : 0xffff
  for (let row = 0; row < height; row++) {
    const rowStart = row * width
    for (let column = 1; column < width; column++) {
      const index = rowStart + column
      samples[index] = ((samples[index] ?? 0) + (samples[index - 1] ?? 0)) & maxValue
    }
  }
}

const TIFF_COMPRESSION_DEFLATE = 8
const TIFF_COMPRESSION_ADOBE_DEFLATE = 32946
const TIFF_PREDICTOR_HORIZONTAL = 2

function decodeTile(
  compressedBytes: ArrayBuffer,
  tileWidth: number,
  tileHeight: number,
  bitsPerSample: number,
  predictor: number,
  isLittleEndian: boolean,
): Uint8Array | Uint16Array {
  const raw = inflateSync(Buffer.from(compressedBytes))
  let samples: Uint8Array | Uint16Array
  if (bitsPerSample === 8) {
    samples = new Uint8Array(raw.buffer, raw.byteOffset, tileWidth * tileHeight).slice()
  } else if (bitsPerSample === 16) {
    const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
    samples = new Uint16Array(tileWidth * tileHeight)
    for (let index = 0; index < samples.length; index++) {
      samples[index] = view.getUint16(index * 2, isLittleEndian)
    }
  } else {
    throw new Error(`Unsupported quality band: ${bitsPerSample} bits per sample`)
  }
  if (predictor === TIFF_PREDICTOR_HORIZONTAL) {
    undoHorizontalPredictor(samples, tileWidth, tileHeight)
  }
  return samples
}

function httpRangeSource(url: string) {
  return {
    url: new URL(url),
    async fetch(offset: number, length?: number): Promise<ArrayBuffer> {
      const lastByte = length === undefined ? '' : String(offset + length - 1)
      const response = await fetch(url, { headers: { Range: `bytes=${offset}-${lastByte}` } })
      if (!response.ok) {
        throw new Error(`Quality band request failed: ${response.status} (${url.split('?')[0]})`)
      }
      return response.arrayBuffer()
    },
  }
}

/** UTM zone definition for a WGS84 UTM EPSG code (326xx north, 327xx south). */
export function utmProjection(epsg: number): string {
  const isNorth = epsg >= 32601 && epsg <= 32660
  const isSouth = epsg >= 32701 && epsg <= 32760
  if (!isNorth && !isSouth) {
    throw new Error(`Expected a WGS84 UTM grid, got EPSG:${epsg}`)
  }
  const zone = epsg % 100
  return `+proj=utm +zone=${zone}${isSouth ? ' +south' : ''} +datum=WGS84 +units=m +no_defs`
}

// ---------------------------------------------------------------- the whole read

export interface QualityBandReading {
  areaCover: AreaCover
  mask: CloudMask
}

interface ReadQualityBandOptions {
  /** URL to read (Landsat needs a SAS token appended). */
  url: string
  /** URL to cite in the mask (without any token). */
  citationUrl: string
  boundingBox: BoundingBoxTuple
  classify: (value: number) => MaskCategory | null
  /** Value assumed for empty (sparse) tiles: the band's own "no data". */
  emptyTileValue: number
  countUncertainAsCloud: boolean
}

const roundCoordinate = (value: number) => Math.round(value * 1e6) / 1e6

/** Reads only the tiles covering the bounding box, then classifies and summarises them. */
export async function readQualityBand({
  url,
  citationUrl,
  boundingBox,
  classify,
  emptyTileValue,
  countUncertainAsCloud,
}: ReadQualityBandOptions): Promise<QualityBandReading> {
  const tiff = await Tiff.create(httpRangeSource(url))
  const image = tiff.images[0]
  if (!image) {
    throw new Error(`No image in ${citationUrl}`)
  }
  const epsg = image.epsg
  if (epsg === null) {
    throw new Error(`No EPSG code in ${citationUrl}`)
  }
  const compression = await image.fetch(TiffTag.Compression)
  if (compression !== TIFF_COMPRESSION_DEFLATE && compression !== TIFF_COMPRESSION_ADOBE_DEFLATE) {
    throw new Error(`Unsupported compression ${String(compression)} in ${citationUrl}`)
  }
  const predictor = Number((await image.fetch(TiffTag.Predictor)) ?? 1)
  const bitsPerSampleTag = await image.fetch(TiffTag.BitsPerSample)
  const bitsPerSample = Number(
    Array.isArray(bitsPerSampleTag) ? bitsPerSampleTag[0] : bitsPerSampleTag,
  )

  const [originX, originY] = image.origin
  const [resolutionX, resolutionY] = image.resolution
  const { width: tileWidth, height: tileHeight } = image.tileSize
  const toUtm = proj4('EPSG:4326', utmProjection(epsg))

  // The pixel window covering the bounding box (UTM is slightly rotated against lon/lat).
  const [west, south, east, north] = boundingBox
  const cornerPixels = (
    [
      [west, south],
      [east, south],
      [east, north],
      [west, north],
    ] as Position[]
  ).map((corner) => {
    const [x, y] = toUtm.forward(corner)
    return [(x - originX) / resolutionX, (y - originY) / resolutionY] as const
  })
  const firstColumn = Math.max(0, Math.floor(Math.min(...cornerPixels.map(([column]) => column))))
  const firstRow = Math.max(0, Math.floor(Math.min(...cornerPixels.map(([, row]) => row))))
  const lastColumn = Math.min(
    image.size.width - 1,
    Math.ceil(Math.max(...cornerPixels.map(([column]) => column))),
  )
  const lastRow = Math.min(
    image.size.height - 1,
    Math.ceil(Math.max(...cornerPixels.map(([, row]) => row))),
  )
  const width = lastColumn - firstColumn + 1
  const height = lastRow - firstRow + 1

  // Decode only the tiles that overlap the window.
  const values = new Uint16Array(width * height).fill(emptyTileValue)
  for (
    let tileY = Math.floor(firstRow / tileHeight);
    tileY <= Math.floor(lastRow / tileHeight);
    tileY++
  ) {
    for (
      let tileX = Math.floor(firstColumn / tileWidth);
      tileX <= Math.floor(lastColumn / tileWidth);
      tileX++
    ) {
      const tile = await image.getTile(tileX, tileY)
      if (!tile) continue
      const samples = decodeTile(
        tile.bytes,
        tileWidth,
        tileHeight,
        bitsPerSample,
        predictor,
        tiff.isLittleEndian,
      )
      for (let tileRow = 0; tileRow < tileHeight; tileRow++) {
        const row = tileY * tileHeight + tileRow
        if (row < firstRow || row > lastRow) continue
        for (let tileColumn = 0; tileColumn < tileWidth; tileColumn++) {
          const column = tileX * tileWidth + tileColumn
          if (column < firstColumn || column > lastColumn) continue
          values[(row - firstRow) * width + (column - firstColumn)] =
            samples[tileRow * tileWidth + tileColumn] ?? emptyTileValue
        }
      }
    }
  }

  // Classify each pixel whose centre lies inside the demo area.
  const pixelToLonLat = (column: number, row: number): Position => {
    const [longitude, latitude] = toUtm.inverse([
      originX + (firstColumn + column) * resolutionX,
      originY + (firstRow + row) * resolutionY,
    ])
    return [roundCoordinate(longitude), roundCoordinate(latitude)]
  }
  const grid = new Int8Array(width * height)
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const [longitude, latitude] = pixelToLonLat(column + 0.5, row + 0.5)
      const isInside =
        longitude >= west && longitude <= east && latitude >= south && latitude <= north
      const category = isInside ? classify(values[row * width + column] ?? emptyTileValue) : null
      grid[row * width + column] = isInside
        ? category
          ? categoryCode(category)
          : CLEAR
        : OUTSIDE_AREA
    }
  }

  const features: CloudMaskFeature[] = maskRectangles(grid, width, height).map((rectangle) => {
    const ring: Position[] = [
      pixelToLonLat(rectangle.firstColumn, rectangle.firstRow),
      pixelToLonLat(rectangle.lastColumn + 1, rectangle.firstRow),
      pixelToLonLat(rectangle.lastColumn + 1, rectangle.lastRow + 1),
      pixelToLonLat(rectangle.firstColumn, rectangle.lastRow + 1),
      pixelToLonLat(rectangle.firstColumn, rectangle.firstRow),
    ]
    return {
      type: 'Feature',
      properties: { category: rectangle.category },
      geometry: { type: 'Polygon', coordinates: [ring] },
    }
  })

  return {
    areaCover: summarizeAreaCover(grid, countUncertainAsCloud),
    mask: {
      type: 'FeatureCollection',
      sourceUrl: citationUrl,
      pixelMeters: Math.abs(resolutionX),
      features,
    },
  }
}

/** Runs `task` over `items` with at most `limit` in flight, keeping the input order. */
export async function mapWithConcurrency<Item, Result>(
  items: readonly Item[],
  limit: number,
  task: (item: Item, index: number) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = new Array(items.length)
  let nextIndex = 0
  const worker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++
      const item = items[index] as Item
      results[index] = await task(item, index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}
