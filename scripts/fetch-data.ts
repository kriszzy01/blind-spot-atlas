/**
 * Build-time data fetchers. Writes static manifests into data/ (committed to git).
 *
 * Sentinel-2: searches Earth Search for one MGRS tile over the demo area for the last
 * 12 months and keeps scenes whose footprint covers the whole area (one per pass).
 * Landsat: searches Planetary Computer for Landsat 8/9 over the same period and keeps Tier 1
 * scenes covering the whole area (one per pass).
 *
 * For every candidate it reads the scene's own quality band (Sentinel-2 SCL, Landsat
 * QA_PIXEL) over the demo area only, so selection and every cloud % describe this area, not
 * a 110-185 km scene. It then picks Sentinel-2 scenes, adds the clearest Sentinel-2 +
 * Landsat pair taken within a day, partners every Sentinel-2 scene with its nearest Landsat
 * pass, and writes data/scenes.json, data/landsat-scenes.json, one cloud mask per shown
 * scene in data/cloud-masks/ and the shown scenes' pixel grid (data/pixel-grid-sentinel2.json).
 *
 * Only metadata, links and small masks are saved; the browser streams pixels later. Landsat
 * links are saved unsigned: the browser adds its own short-lived token. Last, it writes the
 * OpenAQ air-quality stations around the study area (data/openaq-stations.json) and the GBIF
 * records around each image (data/gbif-records.json).
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { DEMO_BBOX } from '../src/app/config.ts'
import {
  type LandsatManifest,
  type LandsatScene,
  landsatManifestSchema,
} from '../src/features/layers/landsat-manifest-schema.ts'
import {
  type AreaCover,
  MAX_CLEAR_PAIR_GAP_DAYS,
  MAX_LANDSAT_PARTNER_GAP_DAYS,
  type SceneManifest,
  type Sentinel2Scene,
  sceneManifestSchema,
} from '../src/features/layers/scene-manifest-schema.ts'
import { type CloudMask, cloudMaskSchema } from '../src/features/uncertainty/cloud-mask-schema.ts'
import { polygonContainsBoundingBox } from '../src/lib/geo.ts'
import { describeGbifManifest, writeGbifRecords } from './gbif-records.ts'
import {
  describeAirQualityManifest,
  readingImagesFromManifests,
  requireOpenAqApiKey,
  writeOpenAqStations,
} from './openaq-stations.ts'
import { findClearestPair, findNearestPartner, keepOnePerPass } from './pair-scenes.ts'
import { writeSentinel2PixelGrid } from './pixel-grid.ts'
import {
  classifyLandsatQaPixel,
  classifySentinel2Scl,
  mapWithConcurrency,
  type QualityBandReading,
  readQualityBand,
} from './quality-mask.ts'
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
/** SCL value 0 is "no data": what an empty (sparse) tile means. */
const SENTINEL2_SCL_NO_DATA = 0

const PLANETARY_COMPUTER_STAC_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1'
const LANDSAT_COLLECTION = 'landsat-c2-l2'
const LANDSAT_TOKEN_URL = `https://planetarycomputer.microsoft.com/api/sas/v1/token/${LANDSAT_COLLECTION}`
/** Tier 1 has the best geolocation; Tier 2 scenes can be shifted, which would fake a gap. */
const LANDSAT_TIER_1 = 'T1'
/** QA_PIXEL bit 0 set means "fill" (no data): what an empty (sparse) tile means. */
const LANDSAT_QA_FILL = 1

/** Quality bands read at once; each read fetches a header and one to four small tiles. */
const QUALITY_READ_CONCURRENCY = 6

const SEARCH_PERIOD_DAYS = 365
const SCENE_MANIFEST_PATH = new URL('../data/scenes.json', import.meta.url)
const LANDSAT_MANIFEST_PATH = new URL('../data/landsat-scenes.json', import.meta.url)
const CLOUD_MASK_DIRECTORY = new URL('../data/cloud-masks/', import.meta.url)

// Checked first, so a missing key stops the run now rather than after the slow scene reads.
const openAqApiKey = requireOpenAqApiKey()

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

/** Reads every candidate's quality band, with progress, keeping results by scene id. */
async function readQualityBands<Candidate extends { sceneId: string }>(
  label: string,
  candidates: readonly Candidate[],
  read: (candidate: Candidate) => Promise<QualityBandReading>,
): Promise<Map<string, QualityBandReading>> {
  let done = 0
  const readings = await mapWithConcurrency(
    candidates,
    QUALITY_READ_CONCURRENCY,
    async (candidate) => {
      const reading = await read(candidate)
      done++
      if (done % 20 === 0 || done === candidates.length) {
        console.info(`  ${label}: read ${done}/${candidates.length} quality bands`)
      }
      return [candidate.sceneId, reading] as const
    },
  )
  return new Map(readings)
}

function requireReading(readings: Map<string, QualityBandReading>, sceneId: string) {
  const reading = readings.get(sceneId)
  if (!reading) {
    throw new Error(`No quality reading for ${sceneId}`)
  }
  return reading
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
  const coveringScenes = stacItems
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

  // The same pass can be listed twice (e.g. a reprocessed copy); count and read it once.
  const onePerPass = keepOnePerPass(
    coveringScenes.map((scene) => ({ ...scene, cloudPercent: scene.tileCloudCoverPercent })),
  ).map(({ cloudPercent: _cloudPercent, ...scene }) => scene)
  if (onePerPass.length === 0) {
    throw new Error(`No ${SENTINEL2_MGRS_TILE} scenes cover the demo area in the search period`)
  }

  const readings = await readQualityBands('Sentinel-2 SCL', onePerPass, (scene) =>
    readQualityBand({
      url: scene.sceneClassificationUrl,
      citationUrl: scene.sceneClassificationUrl,
      boundingBox: DEMO_BBOX,
      classify: classifySentinel2Scl,
      emptyTileValue: SENTINEL2_SCL_NO_DATA,
      // SCL 8 is itself a cloud class (medium probability), so it counts as cloud.
      countUncertainAsCloud: true,
    }),
  )
  const candidates: CandidateScene[] = onePerPass.map((scene) => ({
    ...scene,
    areaCover: requireReading(readings, scene.sceneId).areaCover,
  }))
  return { scenesFound: stacItems.length, candidates, readings }
}

async function fetchLandsatToken(): Promise<string> {
  const response = await fetch(LANDSAT_TOKEN_URL)
  if (!response.ok) {
    throw new Error(`Planetary Computer token request failed: ${response.status}`)
  }
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('token' in body) ||
    typeof body.token !== 'string'
  ) {
    throw new Error('Planetary Computer token response had no token')
  }
  return body.token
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

  const coveringTier1Scenes = stacItems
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

  // A build-time token for reading QA_PIXEL; it is never saved.
  const token = await fetchLandsatToken()
  const readings = await readQualityBands('Landsat QA_PIXEL', onePerPass, (scene) =>
    readQualityBand({
      url: `${scene.qaPixelUrl}?${token}`,
      citationUrl: scene.qaPixelUrl,
      boundingBox: DEMO_BBOX,
      classify: classifyLandsatQaPixel,
      emptyTileValue: LANDSAT_QA_FILL,
      // Dilated cloud is a buffer drawn around clouds, not cloud itself.
      countUncertainAsCloud: false,
    }),
  )
  const candidates: LandsatScene[] = onePerPass.map((scene) => ({
    ...scene,
    areaCover: requireReading(readings, scene.sceneId).areaCover,
  }))
  return { scenesFound: stacItems.length, candidates, readings }
}

const withAreaCloud = <Scene extends { areaCover: AreaCover }>(scene: Scene) => ({
  ...scene,
  cloudPercent: scene.areaCover.cloudPercent,
})

console.info('data:fetch: Sentinel-2')
const sentinel2 = await fetchSentinel2Candidates()
console.info('data:fetch: Landsat')
const landsat = await fetchLandsatCandidates()

const pickedSentinel2Scenes: Sentinel2Scene[] = selectScenes(sentinel2.candidates)

// The comparison pair: the clearest (over this area) Sentinel-2 + Landsat pair within a day.
const clearPair = findClearestPair(
  sentinel2.candidates.map(withAreaCloud),
  landsat.candidates.map(withAreaCloud),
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
  medianAreaCloudPercent: median(
    sentinel2.candidates.map((candidate) => candidate.areaCover.cloudPercent),
  ),
  defaultSceneId: chooseDefaultSceneId(pickedSentinel2Scenes),
  sentinel2Scenes: pickedSentinel2Scenes,
})

// Every Sentinel-2 scene gets its nearest Landsat scene, however cloudy: the panel shows
// the gap and the cloud, rather than hiding an unflattering partner.
const pairings = pickedSentinel2Scenes.flatMap((scene) => {
  const partner = findNearestPartner(
    withAreaCloud(scene),
    landsat.candidates.map(withAreaCloud),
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
  landsatScenes: landsat.candidates.filter((scene) => partneredLandsatSceneIds.has(scene.sceneId)),
  pairings,
})

// One mask per scene the app can show; stale masks from earlier runs are removed.
const shownMasks: Array<[string, CloudMask]> = [
  ...sceneManifest.sentinel2Scenes.map(
    (scene) =>
      [scene.sceneId, requireReading(sentinel2.readings, scene.sceneId).mask] as [
        string,
        CloudMask,
      ],
  ),
  ...landsatManifest.landsatScenes.map(
    (scene) =>
      [scene.sceneId, requireReading(landsat.readings, scene.sceneId).mask] as [string, CloudMask],
  ),
]
await mkdir(CLOUD_MASK_DIRECTORY, { recursive: true })
for (const staleFile of await readdir(CLOUD_MASK_DIRECTORY)) {
  if (staleFile.endsWith('.json')) {
    await rm(new URL(staleFile, CLOUD_MASK_DIRECTORY))
  }
}
for (const [sceneId, mask] of shownMasks) {
  const validMask = cloudMaskSchema.parse(mask)
  await writeFile(
    new URL(`${sceneId}.json`, CLOUD_MASK_DIRECTORY),
    `${JSON.stringify(validMask)}\n`,
  )
}

await writeFile(SCENE_MANIFEST_PATH, `${JSON.stringify(sceneManifest, null, 2)}\n`)
await writeFile(LANDSAT_MANIFEST_PATH, `${JSON.stringify(landsatManifest, null, 2)}\n`)
// The shown scenes' real 10 m pixel edges, for the map's ResolutionGhost lines.
const pixelGridLineCount = await writeSentinel2PixelGrid(sceneManifest)

const describeCover = (cover: AreaCover) =>
  `${cover.cloudPercent.toFixed(1)}% cloud + ${cover.shadowPercent.toFixed(1)}% shadow here`

console.info(
  `data:fetch: wrote ${sceneManifest.sentinel2Scenes.length} Sentinel-2 scenes ` +
    `(${sceneManifest.scenesCoveringArea} passes cover the area, median cloud here ` +
    `${sceneManifest.medianAreaCloudPercent.toFixed(1)}%, median tile cloud ` +
    `${sceneManifest.medianTileCloudCoverPercent.toFixed(1)}%) to data/scenes.json`,
)
for (const scene of sceneManifest.sentinel2Scenes) {
  const pairing = pairings.find((each) => each.sentinel2SceneId === scene.sceneId)
  const partner = landsatManifest.landsatScenes.find(
    (landsatScene) => landsatScene.sceneId === pairing?.landsatSceneId,
  )
  const partnerText = partner
    ? `Landsat ${partner.acquiredAt.slice(0, 10)} (${pairing?.gapDays.toFixed(2)} d, ` +
      `${describeCover(partner.areaCover)})`
    : 'no Landsat partner'
  console.info(
    `  ${scene.acquiredAt.slice(0, 10)}  ${scene.selectionReason.padEnd(13)} ` +
      `${describeCover(scene.areaCover)} (tile ${scene.tileCloudCoverPercent.toFixed(0)}%)  → ${partnerText}`,
  )
}
console.info(
  `data:fetch: wrote ${landsatManifest.landsatScenes.length} Landsat partners ` +
    `(${landsatManifest.scenesCoveringArea} Tier 1 passes cover the area) and ` +
    `${shownMasks.length} cloud masks to data/cloud-masks/`,
)
console.info(
  `data:fetch: wrote ${pixelGridLineCount} pixel-edge lines to data/pixel-grid-sentinel2.json`,
)
// Readings and records for exactly the images just picked, so both follow the timeline.
const shownImages = readingImagesFromManifests(sceneManifest, landsatManifest)
console.info(describeAirQualityManifest(await writeOpenAqStations(openAqApiKey, shownImages)))
console.info(describeGbifManifest(await writeGbifRecords(shownImages)))
