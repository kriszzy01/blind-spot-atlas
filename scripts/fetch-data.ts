/**
 * Build-time data fetchers. Writes static manifests into data/ (committed to git).
 *
 * Sentinel-2: searches Earth Search for one MGRS tile over the demo area for the last
 * 12 months, keeps scenes whose footprint covers the whole area, picks a few, and writes
 * data/scenes.json. Only metadata and COG links are saved; the browser streams pixels later.
 *
 * Step 4 adds Landsat. Step 6 adds OpenAQ stations (needs OPENAQ_API_KEY in .env).
 */
import { writeFile } from 'node:fs/promises'
import { DEMO_BBOX } from '../src/app/config.ts'
import {
  type SceneManifest,
  sceneManifestSchema,
} from '../src/features/layers/scene-manifest-schema.ts'
import { polygonContainsBoundingBox } from '../src/lib/geo.ts'
import { type CandidateScene, chooseDefaultSceneId, median, selectScenes } from './select-scenes.ts'
import { getSharedReflectanceEncoding, getStacItemSelfUrl, searchAllStacItems } from './stac.ts'

const EARTH_SEARCH_API_URL = 'https://earth-search.aws.element84.com/v1'
const SENTINEL2_COLLECTION = 'sentinel-2-c1-l2a'
/** This tile (UTM zone 33) covers the whole demo area; Berlin also sits in zone-32 tiles. */
const SENTINEL2_MGRS_TILE = 'MGRS-33UUU'
const SEARCH_PERIOD_DAYS = 365
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)

async function buildSceneManifest(): Promise<SceneManifest> {
  const searchEnd = new Date()
  const searchStart = new Date(searchEnd.getTime() - SEARCH_PERIOD_DAYS * 24 * 60 * 60 * 1000)
  const [west, south, east, north] = DEMO_BBOX

  const stacItems = await searchAllStacItems(`${EARTH_SEARCH_API_URL}/search`, {
    collections: [SENTINEL2_COLLECTION],
    intersects: {
      type: 'Polygon',
      coordinates: [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    },
    datetime: `${searchStart.toISOString()}/${searchEnd.toISOString()}`,
    query: { 'grid:code': { eq: SENTINEL2_MGRS_TILE } },
    sortby: [{ field: 'properties.datetime', direction: 'desc' }],
    limit: 100,
  })

  // A tile's footprint can stop partway across the area where the satellite's swath ends.
  const candidateScenes: CandidateScene[] = stacItems
    .filter((stacItem) => polygonContainsBoundingBox(stacItem.geometry.coordinates, DEMO_BBOX))
    .map((stacItem) => ({
      sceneId: stacItem.id,
      platform: stacItem.properties.platform,
      acquiredAt: stacItem.properties.datetime,
      tileCloudCoverPercent: stacItem.properties['eo:cloud_cover'],
      bandUrls: {
        red: stacItem.assets.red.href,
        green: stacItem.assets.green.href,
        blue: stacItem.assets.blue.href,
      },
      reflectanceEncoding: getSharedReflectanceEncoding(stacItem),
      sceneClassificationUrl: stacItem.assets.scl.href,
      stacItemUrl: getStacItemSelfUrl(stacItem),
    }))

  if (candidateScenes.length === 0) {
    throw new Error(`No ${SENTINEL2_MGRS_TILE} scenes cover the demo area in the search period`)
  }

  const pickedScenes = selectScenes(candidateScenes)

  return sceneManifestSchema.parse({
    generatedAt: searchEnd.toISOString(),
    stacApiUrl: EARTH_SEARCH_API_URL,
    collection: SENTINEL2_COLLECTION,
    mgrsTile: SENTINEL2_MGRS_TILE,
    searchBbox: DEMO_BBOX,
    searchPeriod: { start: searchStart.toISOString(), end: searchEnd.toISOString() },
    scenesFound: stacItems.length,
    scenesCoveringArea: candidateScenes.length,
    medianTileCloudCoverPercent: median(
      candidateScenes.map((candidate) => candidate.tileCloudCoverPercent),
    ),
    defaultSceneId: chooseDefaultSceneId(pickedScenes),
    sentinel2Scenes: pickedScenes,
  })
}

const sceneManifest = await buildSceneManifest()
await writeFile(SCENE_MANIFEST_PATH, `${JSON.stringify(sceneManifest, null, 2)}\n`)

console.info(
  `data:fetch: wrote ${sceneManifest.sentinel2Scenes.length} Sentinel-2 scenes ` +
    `(${sceneManifest.scenesCoveringArea} of ${sceneManifest.scenesFound} cover the area, ` +
    `median tile cloud ${sceneManifest.medianTileCloudCoverPercent.toFixed(1)}%) to data/scenes.json`,
)
for (const scene of sceneManifest.sentinel2Scenes) {
  console.info(
    `  ${scene.acquiredAt.slice(0, 10)}  ${scene.selectionReason.padEnd(13)} ` +
      `tile cloud ${scene.tileCloudCoverPercent.toFixed(1)}%  ${scene.sceneId}`,
  )
}
