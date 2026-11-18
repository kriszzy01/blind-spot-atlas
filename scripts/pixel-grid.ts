/**
 * Sentinel-2's real pixel grid over the study area, for the map's ResolutionGhost lines.
 *
 * Reads the 10 m red band's grid (EPSG code, origin and pixel size) from each shown scene's
 * STAC item, checks they all share it (they do when they share an MGRS tile), and writes one
 * straight line per pixel edge, projected to longitude/latitude and clipped to the study area,
 * to data/pixel-grid-sentinel2.json. Lines are exact at their ends; between them the error of
 * drawing a projected straight line as a lon/lat straight line is far below a millimetre here.
 *
 * Run on its own with `pnpm data:grid` (reads data/scenes.json, so no scenes are re-picked);
 * `pnpm data:fetch` also runs it after picking scenes.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import proj4 from 'proj4'
import { z } from 'zod'
import { type BoundingBox, DEMO_BBOX } from '../src/app/config.ts'
import { type PixelGrid, pixelGridSchema } from '../src/features/layers/pixel-grid-schema.ts'
import {
  type SceneManifest,
  sceneManifestSchema,
} from '../src/features/layers/scene-manifest-schema.ts'
import { utmProjection } from './quality-mask.ts'

export const PIXEL_GRID_PATH = new URL('../data/pixel-grid-sentinel2.json', import.meta.url)
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)
/** 7 decimals of a degree is about 1 cm: plenty for 10 m pixels, and keeps the file small. */
const COORDINATE_DECIMALS = 7

type Position = [longitude: number, latitude: number]

/** A north-up projected grid: pixel edges at originX + k·size and originY − k·size. */
export interface ProjectedGrid {
  epsg: number
  originX: number
  originY: number
  pixelMeters: number
}

/** The part of a Sentinel-2 STAC item that describes the 10 m bands' grid. */
const gridItemSchema = z.object({
  properties: z.object({ 'proj:epsg': z.number().int() }),
  assets: z.object({
    red: z.object({
      // [pixel width, row rotation, origin x, column rotation, −pixel height, origin y]
      'proj:transform': z.tuple([
        z.number().positive(),
        z.literal(0),
        z.number(),
        z.literal(0),
        z.number().negative(),
        z.number(),
      ]),
    }),
  }),
})

/** Reads a scene's 10 m grid from its STAC item; square, north-up pixels only. */
export function readProjectedGrid(stacItem: unknown): ProjectedGrid {
  const item = gridItemSchema.parse(stacItem)
  const [pixelWidth, , originX, , negativePixelHeight, originY] = item.assets.red['proj:transform']
  if (pixelWidth !== -negativePixelHeight) {
    throw new Error(`Expected square pixels, got ${pixelWidth} × ${-negativePixelHeight} m`)
  }
  return { epsg: item.properties['proj:epsg'], originX, originY, pixelMeters: pixelWidth }
}

/** Grid edge values covering [min, max]: origin + k·step for every whole k in range. */
function edgeValues(origin: number, step: number, min: number, max: number): number[] {
  const values: number[] = []
  for (let k = Math.ceil((min - origin) / step); origin + k * step <= max; k++) {
    values.push(origin + k * step)
  }
  return values
}

/**
 * Clips the segment from → to to the box (Liang–Barsky); null when it misses the box.
 * Grid lines are straight enough in lon/lat over a few kilometres to clip there.
 */
export function clipSegmentToBox(
  from: Position,
  to: Position,
  [west, south, east, north]: BoundingBox,
): [Position, Position] | null {
  const deltaX = to[0] - from[0]
  const deltaY = to[1] - from[1]
  let enter = 0
  let exit = 1
  for (const [edgeDirection, edgeDistance] of [
    [-deltaX, from[0] - west],
    [deltaX, east - from[0]],
    [-deltaY, from[1] - south],
    [deltaY, north - from[1]],
  ] as const) {
    if (edgeDirection === 0) {
      if (edgeDistance < 0) return null
      continue
    }
    const crossing = edgeDistance / edgeDirection
    if (edgeDirection < 0) enter = Math.max(enter, crossing)
    else exit = Math.min(exit, crossing)
    if (enter > exit) return null
  }
  const at = (share: number): Position => [from[0] + share * deltaX, from[1] + share * deltaY]
  return [at(enter), at(exit)]
}

const roundCoordinate = (value: number) => Number(value.toFixed(COORDINATE_DECIMALS))

/**
 * Every pixel edge of the grid that crosses the box, as lon/lat segments clipped to it:
 * vertical edges (constant x) first, then horizontal ones (constant y).
 */
export function buildPixelGridLines(grid: ProjectedGrid, box: BoundingBox): [Position, Position][] {
  const projection = proj4('EPSG:4326', utmProjection(grid.epsg))
  const [west, south, east, north] = box
  const corners = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ].map((corner) => projection.forward(corner))
  const xs = corners.map(([x]) => x ?? 0)
  const ys = corners.map(([, y]) => y ?? 0)
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)]
  const toLonLat = (x: number, y: number): Position => {
    const [longitude = 0, latitude = 0] = projection.inverse([x, y])
    return [longitude, latitude]
  }

  const segments = [
    ...edgeValues(grid.originX, grid.pixelMeters, minX, maxX).map(
      (x) => [toLonLat(x, minY), toLonLat(x, maxY)] as const,
    ),
    // Rows count down from the origin (north-up), so the edges are origin − k·size.
    ...edgeValues(-grid.originY, grid.pixelMeters, -maxY, -minY).map(
      (negativeY) => [toLonLat(minX, -negativeY), toLonLat(maxX, -negativeY)] as const,
    ),
  ]
  return segments.flatMap(([from, to]) => {
    const clipped = clipSegmentToBox(from, to, box)
    return clipped
      ? [
          clipped.map(([longitude, latitude]) => [
            roundCoordinate(longitude),
            roundCoordinate(latitude),
          ]) as [Position, Position],
        ]
      : []
  })
}

/**
 * Reads the shown scenes' grids from their STAC items, checks they agree, and writes the
 * study area's pixel edges to data/. Returns the number of lines written.
 */
export async function writeSentinel2PixelGrid(manifest: SceneManifest): Promise<number> {
  const sourceUrls = manifest.sentinel2Scenes.map((scene) => scene.stacItemUrl)
  const grids = await Promise.all(
    sourceUrls.map(async (url) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`STAC item ${url} answered ${response.status}`)
      return readProjectedGrid(await response.json())
    }),
  )
  const [grid] = grids
  if (!grid) throw new Error('No Sentinel-2 scenes to read a pixel grid from')
  const mismatch = grids.find((other) => JSON.stringify(other) !== JSON.stringify(grid))
  if (mismatch) {
    throw new Error(
      `Shown scenes use different pixel grids (${JSON.stringify(grid)} vs ${JSON.stringify(mismatch)}); one grid file can't describe them`,
    )
  }
  const pixelGrid: PixelGrid = pixelGridSchema.parse({
    type: 'Feature',
    properties: { ...grid, sourceUrls },
    geometry: { type: 'MultiLineString', coordinates: buildPixelGridLines(grid, DEMO_BBOX) },
  })
  await writeFile(PIXEL_GRID_PATH, `${JSON.stringify(pixelGrid)}\n`)
  return pixelGrid.geometry.coordinates.length
}

// `pnpm data:grid`: regenerate the grid for the scenes already in data/scenes.json.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifest = sceneManifestSchema.parse(
    JSON.parse(await readFile(SCENE_MANIFEST_PATH, 'utf8')),
  )
  const lineCount = await writeSentinel2PixelGrid(manifest)
  console.info(`data:grid: wrote ${lineCount} pixel-edge lines to data/pixel-grid-sentinel2.json`)
}
