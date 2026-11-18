import { type DataCardContent, dataCardSchema } from '@/features/layers/data-card-schema'
import {
  copernicusModifiedNotice,
  describePassRate,
  VERIFIED_SOURCES,
} from '@/features/layers/data-card-sources'
import {
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  splitCloudCover,
} from '@/features/layers/scene-format'
import { sceneManifest } from '@/features/layers/scene-manifest'
import type { SceneManifest, Sentinel2Scene } from '@/features/layers/scene-manifest-schema'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'

/**
 * The Sentinel-2 data card for one scene. Every claim cites the record it comes from,
 * including the primary sources for the licence notice and the SCL class meanings.
 */
export function buildSentinel2DataCard(
  scene: Sentinel2Scene,
  manifest: SceneManifest = sceneManifest,
): DataCardContent {
  const tileName = manifest.mgrsTile.replace(/^MGRS-/, '')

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
        value: describePassRate(manifest),
        sourceIds: ['scene-search'],
        needsVerification: false,
      },
      {
        term: 'Acquired',
        value: `${formatSceneDate(scene.acquiredAt)} · ${formatSceneTime(scene.acquiredAt)} · ${splitCloudCover(scene.areaCover, 'sentinel2').totalPercent}% cloud and ${Math.round(scene.areaCover.shadowPercent)}% shadow over this area (${Math.round(scene.tileCloudCoverPercent)}% cloud over the whole tile)`,
        sourceIds: ['scene-item', 'scene-classification'],
        needsVerification: false,
      },
      {
        term: 'Cloud %',
        // The same definition as the Landsat card, so the two sensors' figures compare.
        value:
          "the share of this area's pixels the scene classification band calls cloud: certain (cloud, class 9; thin cirrus, 10; hatched on the map) plus possible (medium-probability cloud, 8; dotted). Unclassified pixels (7) are dotted too but are not cloud, so they are not counted",
        sourceIds: ['scene-classification', VERIFIED_SOURCES.sentinel2SclClasses.id],
        needsVerification: false,
      },
      {
        term: 'Cloud mask',
        value:
          "Hatched (not observed) where the scene classification band (SCL, 20 m) says cloud (class 9), thin cirrus (10), cloud shadow (3) or no data (0, 1); dotted (uncertain: the band isn't sure) where it says medium-probability cloud (8) or unclassified (7)",
        sourceIds: ['scene-classification', VERIFIED_SOURCES.sentinel2SclClasses.id],
        needsVerification: false,
      },
      {
        term: 'Licence',
        // "Modified" because we composite and rescale the bands. The notice doesn't define
        // [Year]; we use the acquisition year, and say so.
        value: `${copernicusModifiedNotice(scene.acquiredAt)} (modified: bands composited and rescaled; year read as the acquisition year)`,
        sourceIds: [VERIFIED_SOURCES.copernicusLegalNotice.id],
        needsVerification: false,
      },
      {
        term: 'Cannot see',
        value: `through clouds (MSI is an optical sensor), or anything smaller than one ${SENTINEL2_PIXEL_METERS} m pixel`,
        sourceIds: ['collection', 'scene-item'],
        needsVerification: false,
      },
      {
        term: 'Known biases',
        value: `over an area this small, cloud is close to all or nothing: the median pass had ${Math.round(manifest.medianAreaCloudPercent)}% cloud here, against ${Math.round(manifest.medianTileCloudCoverPercent)}% for the whole tile ${tileName}; the scenes shown are curated, not random`,
        sourceIds: ['scene-search', 'scene-classification', 'selection-rules'],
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
        id: 'scene-classification',
        label: `Scene classification band (SCL) of ${scene.sceneId}, read over the demo area at build time`,
        url: scene.sceneClassificationUrl,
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
      VERIFIED_SOURCES.sentinel2SclClasses,
      VERIFIED_SOURCES.copernicusLegalNotice,
    ],
  })
}
