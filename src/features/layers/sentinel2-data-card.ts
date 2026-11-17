import { type DataCardContent, dataCardSchema } from '@/features/layers/data-card-schema'
import { formatPlatform, formatSceneDate, formatSceneTime } from '@/features/layers/scene-format'
import { sceneManifest } from '@/features/layers/scene-manifest'
import type { SceneManifest, Sentinel2Scene } from '@/features/layers/scene-manifest-schema'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const AVERAGE_DAYS_PER_MONTH = 30.44

/** How often the satellites passed over the demo area, measured from the build-time search. */
export function describeSentinel2Passes(manifest: SceneManifest): string {
  const periodDays =
    (Date.parse(manifest.searchPeriod.end) - Date.parse(manifest.searchPeriod.start)) /
    MILLISECONDS_PER_DAY
  const periodMonths = Math.round(periodDays / AVERAGE_DAYS_PER_MONTH)
  const daysBetweenPasses = periodDays / manifest.scenesCoveringArea
  return `${manifest.scenesCoveringArea} over this area in the last ${periodMonths} months (~every ${daysBetweenPasses.toFixed(1)} days)`
}

/**
 * The Sentinel-2 data card for one scene. Every claim cites the record it comes from;
 * anything not yet checked is marked for verification. Validated against dataCardSchema.
 */
export function buildSentinel2DataCard(
  scene: Sentinel2Scene,
  manifest: SceneManifest = sceneManifest,
): DataCardContent {
  const tileName = manifest.mgrsTile.replace(/^MGRS-/, '')
  const acquisitionYear = new Date(scene.acquiredAt).getUTCFullYear()

  return dataCardSchema.parse({
    layerId: 'sentinel-2',
    fields: [
      {
        term: 'Source',
        value: 'Copernicus Sentinel-2 Collection 1 Level-2A, via Earth Search (AWS Open Data)',
        sourceIds: ['collection'],
        needsVerification: false,
      },
      {
        term: 'Sensor',
        value: `${formatPlatform(scene.platform)} · Multispectral Instrument (MSI)`,
        sourceIds: ['scene-item', 'collection'],
        needsVerification: false,
      },
      {
        term: 'Resolution',
        value: `${SENTINEL2_PIXEL_METERS} m true colour`,
        sourceIds: ['scene-item'],
        needsVerification: false,
      },
      {
        term: 'Passes',
        value: describeSentinel2Passes(manifest),
        sourceIds: ['scene-search'],
        needsVerification: false,
      },
      {
        term: 'Acquired',
        value: `${formatSceneDate(scene.acquiredAt)} · ${formatSceneTime(scene.acquiredAt)} · tile cloud ${Math.round(scene.tileCloudCoverPercent)}%`,
        sourceIds: ['scene-item'],
        needsVerification: false,
      },
      {
        term: 'Licence',
        // The collection links ESA's Sentinel Data Legal Notice; its exact attribution
        // wording hasn't been checked yet.
        value: `Contains modified Copernicus Sentinel data ${acquisitionYear}`,
        sourceIds: ['collection'],
        needsVerification: true,
      },
      {
        term: 'Cannot see',
        value: `through clouds (MSI is an optical sensor), or anything smaller than one ${SENTINEL2_PIXEL_METERS} m pixel`,
        sourceIds: ['collection', 'scene-item'],
        needsVerification: false,
      },
      {
        term: 'Known biases',
        value: `cloud % is for the whole tile ${tileName}, not this area (median ${Math.round(manifest.medianTileCloudCoverPercent)}% over the period); the scenes shown are curated, not random`,
        sourceIds: ['scene-item', 'scene-search', 'selection-rules'],
        needsVerification: false,
      },
    ],
    sources: [
      {
        id: 'collection',
        label: `Earth Search STAC collection ${manifest.collection} (instrument, licence link)`,
        url: `${manifest.stacApiUrl}/collections/${manifest.collection}`,
      },
      {
        id: 'scene-item',
        label: `STAC item ${scene.sceneId} (platform, 10 m red/green/blue bands, cloud cover)`,
        url: scene.stacItemUrl,
      },
      {
        id: 'scene-search',
        label: `Build-time STAC search over the demo area, ${formatSceneDate(manifest.generatedAt)}`,
        url: manifest.stacApiUrl,
      },
      {
        id: 'selection-rules',
        label: 'This project’s scene selection rules (scripts/select-scenes.ts)',
      },
    ],
  })
}
