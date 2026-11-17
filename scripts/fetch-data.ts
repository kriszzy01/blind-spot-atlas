/**
 * Build-time data fetchers. Writes static manifests into data/ (committed to git).
 *
 * Sentinel-2: searches Earth Search for one MGRS tile over the demo area for the last
 * 12 months, keeps scenes whose footprint covers the whole area (one per pass), picks a few,
 * and writes data/scenes.json.
 *
 * Landsat: searches Planetary Computer for Landsat 8/9 over the same period, keeps Tier 1
 * scenes covering the whole area (one per pass), adds the clearest Sentinel-2 + Landsat pair
 * taken within a day as an extra Sentinel-2 scene, partners every Sentinel-2 scene with its
 * nearest Landsat scene, and writes data/landsat-scenes.json.
 *
 * Only metadata and COG links are saved; the browser streams pixels later. Landsat links
 * are saved unsigned: the browser adds a short-lived token. Step 6 adds OpenAQ stations.
 */
import { writeFile } from 'node:fs/promises'
import { DEMO_BBOX } from '../src/app/config.ts'
import {
  type LandsatManifest,
  type LandsatScene,
  landsatManifestSchema,
} from '../src/features/layers/landsat-manifest-schema.ts'
import {
  MAX_CLEAR_PAIR_GAP_DAYS,
  MAX_LANDSAT_PARTNER_GAP_DAYS,
  type SceneManifest,
  type Sentinel2Scene,
  sceneManifestSchema,
} from '../src/features/layers/scene-manifest-schema.ts'
import { polygonContainsBoundingBox } from '../src/lib/geo.ts'
import { findClearestPair, findNearestPartner, keepOnePerPass } from './pair-scenes.ts'
import { type CandidateScene, chooseDefaultSceneId, median, selectScenes } from './select-scenes.ts'
import {
  getSharedReflectanceEncoding,
  getStacItemSelfUrl,
  landsatStacItemSchema,
  searchAllStacItems,
  sentinel2StacItemSchema,
} from './stac.ts'

const EARTH_SEARCH_API_URL = 'https://earth-search.aws.element84.com/v1'
const SENTINEL2_COLLECTION = 'sentinel-2-c1-l2a'
/** This tile (UTM zone 33) covers the whole demo area; Berlin also sits in zone-32 tiles. */
const SENTINEL2_MGRS_TILE = 'MGRS-33UUU'

const PLANETARY_COMPUTER_STAC_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1'
const LANDSAT_COLLECTION = 'landsat-c2-l2'
const LANDSAT_TOKEN_URL = `https://planetarycomputer.microsoft.com/api/sas/v1/token/${LANDSAT_COLLECTION}`
/** Tier 1 has the best geolocation; Tier 2 scenes can be shifted, which would fake a gap. */
const LANDSAT_TIER_1 = 'T1'

const SEARCH_PERIOD_DAYS = 365
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)
const LANDSAT_MANIFEST_PATH = new URL('../data/landsat-scenes.json', import.meta.url)

const searchEnd = new Date()
const searchStart = new Date(searchEnd.getTime() - SEARCH_PERIOD_DAYS * 24 * 60 * 60 * 1000)
const searchPeriod = { start: searchStart.toISOString(), end: searchEnd.toISOString() }

function demoAreaPolygon() {
  const [west, south, east, north] = DEMO_BBOX
  return {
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
  }
}

async function fetchSentinel2Candidates() {
  const stacItems = await searchAllStacItems(
    `${EARTH_SEARCH_API_URL}/search`,
    {
      collections: [SENTINEL2_COLLECTION],
      intersects: demoAreaPolygon(),
      datetime: `${searchPeriod.start}/${searchPeriod.end}`,
      query: { 'grid:code': { eq: SENTINEL2_MGRS_TILE } },
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      limit: 100,
    },
    sentinel2StacItemSchema,
  )

  // A tile's footprint can stop partway across the area where the satellite's swath ends.
  const coveringScenes: CandidateScene[] = stacItems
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

  // The same pass can be listed twice (e.g. a reprocessed copy); count and pick it once.
  const onePerPass = keepOnePerPass(
    coveringScenes.map((scene) => ({ ...scene, cloudPercent: scene.tileCloudCoverPercent })),
  ).map(({ cloudPercent: _cloudPercent, ...scene }) => scene)

  if (onePerPass.length === 0) {
    throw new Error(`No ${SENTINEL2_MGRS_TILE} scenes cover the demo area in the search period`)
  }
  return { scenesFound: stacItems.length, candidates: onePerPass }
}

async function fetchLandsatCandidates() {
  const stacItems = await searchAllStacItems(
    `${PLANETARY_COMPUTER_STAC_URL}/search`,
    {
      collections: [LANDSAT_COLLECTION],
      intersects: demoAreaPolygon(),
      datetime: `${searchPeriod.start}/${searchPeriod.end}`,
      query: { platform: { in: ['landsat-8', 'landsat-9'] } },
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      limit: 100,
    },
    landsatStacItemSchema,
  )

  const coveringTier1Scenes: LandsatScene[] = stacItems
    .filter(
      (stacItem) =>
        stacItem.properties['landsat:collection_category'] === LANDSAT_TIER_1 &&
        polygonContainsBoundingBox(stacItem.geometry.coordinates, DEMO_BBOX),
    )
    .map((stacItem) => ({
      sceneId: stacItem.id,
      platform: stacItem.properties.platform,
      acquiredAt: stacItem.properties.datetime,
      sceneCloudCoverPercent: stacItem.properties['eo:cloud_cover'],
      wrsPath: stacItem.properties['landsat:wrs_path'],
      wrsRow: stacItem.properties['landsat:wrs_row'],
      bandUrls: {
        red: stacItem.assets.red.href,
        green: stacItem.assets.green.href,
        blue: stacItem.assets.blue.href,
      },
      reflectanceEncoding: getSharedReflectanceEncoding(stacItem),
      qaPixelUrl: stacItem.assets.qa_pixel.href,
      stacItemUrl: getStacItemSelfUrl(stacItem),
    }))

  // Neighbouring WRS rows overlap over Berlin, so one pass often appears as two scenes.
  const onePerPass = keepOnePerPass(
    coveringTier1Scenes.map((scene) => ({ ...scene, cloudPercent: scene.sceneCloudCoverPercent })),
  ).map(({ cloudPercent: _cloudPercent, ...scene }) => scene)

  return { scenesFound: stacItems.length, candidates: onePerPass }
}

function asPairCandidate(scene: CandidateScene | Sentinel2Scene) {
  return { ...scene, cloudPercent: scene.tileCloudCoverPercent }
}

const sentinel2 = await fetchSentinel2Candidates()
const landsat = await fetchLandsatCandidates()

const pickedSentinel2Scenes: Sentinel2Scene[] = selectScenes(sentinel2.candidates)

// The comparison pair: the clearest Sentinel-2 + Landsat pair taken within a day.
const clearPair = findClearestPair(
  sentinel2.candidates.map(asPairCandidate),
  landsat.candidates.map((scene) => ({ ...scene, cloudPercent: scene.sceneCloudCoverPercent })),
  MAX_CLEAR_PAIR_GAP_DAYS,
)
if (
  clearPair &&
  !pickedSentinel2Scenes.some((scene) => scene.sceneId === clearPair.sentinel2.sceneId)
) {
  const { cloudPercent: _cloudPercent, ...clearPairScene } = clearPair.sentinel2
  pickedSentinel2Scenes.push({ ...clearPairScene, selectionReason: 'clear-pair' })
  pickedSentinel2Scenes.sort((first, second) => second.acquiredAt.localeCompare(first.acquiredAt))
}

const sceneManifest: SceneManifest = sceneManifestSchema.parse({
  generatedAt: searchEnd.toISOString(),
  stacApiUrl: EARTH_SEARCH_API_URL,
  collection: SENTINEL2_COLLECTION,
  mgrsTile: SENTINEL2_MGRS_TILE,
  searchBbox: DEMO_BBOX,
  searchPeriod,
  scenesFound: sentinel2.scenesFound,
  scenesCoveringArea: sentinel2.candidates.length,
  medianTileCloudCoverPercent: median(
    sentinel2.candidates.map((candidate) => candidate.tileCloudCoverPercent),
  ),
  defaultSceneId: chooseDefaultSceneId(pickedSentinel2Scenes),
  sentinel2Scenes: pickedSentinel2Scenes,
})

// Every Sentinel-2 scene gets its nearest Landsat scene, however cloudy: the panel shows
// the gap and the cloud, rather than hiding an unflattering partner.
const pairings = pickedSentinel2Scenes.flatMap((scene) => {
  const partner = findNearestPartner(
    asPairCandidate(scene),
    landsat.candidates.map((landsatScene) => ({
      ...landsatScene,
      cloudPercent: landsatScene.sceneCloudCoverPercent,
    })),
    MAX_LANDSAT_PARTNER_GAP_DAYS,
  )
  return partner
    ? [
        {
          sentinel2SceneId: scene.sceneId,
          landsatSceneId: partner.landsat.sceneId,
          gapDays: partner.gapDays,
        },
      ]
    : []
})
const partneredLandsatSceneIds = new Set(pairings.map((pairing) => pairing.landsatSceneId))

const landsatManifest: LandsatManifest = landsatManifestSchema.parse({
  generatedAt: searchEnd.toISOString(),
  stacApiUrl: PLANETARY_COMPUTER_STAC_URL,
  collection: LANDSAT_COLLECTION,
  tokenUrl: LANDSAT_TOKEN_URL,
  searchPeriod,
  scenesFound: landsat.scenesFound,
  scenesCoveringArea: landsat.candidates.length,
  landsatScenes: landsat.candidates
    .filter((scene) => partneredLandsatSceneIds.has(scene.sceneId))
    .map(({ ...scene }) => scene),
  pairings,
})

await writeFile(SCENE_MANIFEST_PATH, `${JSON.stringify(sceneManifest, null, 2)}\n`)
await writeFile(LANDSAT_MANIFEST_PATH, `${JSON.stringify(landsatManifest, null, 2)}\n`)

console.info(
  `data:fetch: wrote ${sceneManifest.sentinel2Scenes.length} Sentinel-2 scenes ` +
    `(${sceneManifest.scenesCoveringArea} passes cover the area, ` +
    `median tile cloud ${sceneManifest.medianTileCloudCoverPercent.toFixed(1)}%) to data/scenes.json`,
)
for (const scene of sceneManifest.sentinel2Scenes) {
  const pairing = pairings.find((each) => each.sentinel2SceneId === scene.sceneId)
  const partner = landsatManifest.landsatScenes.find(
    (landsatScene) => landsatScene.sceneId === pairing?.landsatSceneId,
  )
  const partnerText = partner
    ? `Landsat ${partner.acquiredAt.slice(0, 10)} (${pairing?.gapDays.toFixed(2)} d, ` +
      `${partner.sceneCloudCoverPercent.toFixed(0)}% cloud)`
    : 'no Landsat partner'
  console.info(
    `  ${scene.acquiredAt.slice(0, 10)}  ${scene.selectionReason.padEnd(13)} ` +
      `tile cloud ${scene.tileCloudCoverPercent.toFixed(1).padStart(5)}%  → ${partnerText}`,
  )
}
console.info(
  `data:fetch: wrote ${landsatManifest.landsatScenes.length} Landsat partners ` +
    `(${landsatManifest.scenesCoveringArea} Tier 1 passes cover the area) to data/landsat-scenes.json`,
)
