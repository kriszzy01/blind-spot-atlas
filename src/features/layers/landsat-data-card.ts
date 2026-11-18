import { type DataCardContent, dataCardSchema } from '@/features/layers/data-card-schema'
import {
  describePassRate,
  usgsImageCredit,
  VERIFIED_SOURCES,
} from '@/features/layers/data-card-sources'
import type { LandsatPartner } from '@/features/layers/landsat-manifest'
import { landsatManifest } from '@/features/layers/landsat-manifest'
import type { LandsatManifest } from '@/features/layers/landsat-manifest-schema'
import {
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  formatTimeGap,
  splitCloudCover,
} from '@/features/layers/scene-format'
import { LANDSAT_PIXEL_METERS } from '@/features/layers/sensor-resolution'

/**
 * The Landsat data card for the partner of a Sentinel-2 scene. Every claim cites the record
 * it comes from, including USGS's own pages for the credit line and the QA_PIXEL bits.
 */
export function buildLandsatDataCard(
  partner: LandsatPartner,
  manifest: LandsatManifest = landsatManifest,
): DataCardContent {
  const { scene, pairing } = partner
  const satelliteName = formatPlatform(scene.platform)

  return dataCardSchema.parse({
    layerId: 'landsat',
    fields: [
      {
        term: 'Source',
        value:
          'USGS Landsat Collection 2 Level-2 surface reflectance, via Microsoft Planetary Computer',
        sourceIds: ['collection'],
        needsVerification: false,
      },
      {
        term: 'Sensor',
        value: `${satelliteName} · OLI/TIRS · Worldwide Reference System path ${scene.wrsPath}, row ${scene.wrsRow}`,
        sourceIds: ['scene-item'],
        needsVerification: false,
      },
      {
        term: 'Resolution',
        value: `${LANDSAT_PIXEL_METERS} m true colour`,
        sourceIds: ['scene-item'],
        needsVerification: false,
      },
      {
        term: 'Passes',
        value: `${describePassRate(manifest)}, Tier 1 only`,
        sourceIds: ['scene-search'],
        needsVerification: false,
      },
      {
        term: 'Acquired',
        value: `${formatSceneDate(scene.acquiredAt)} · ${formatSceneTime(scene.acquiredAt)} · ${splitCloudCover(scene.areaCover, 'landsat').totalPercent}% cloud and ${Math.round(scene.areaCover.shadowPercent)}% shadow over this area (${Math.round(scene.sceneCloudCoverPercent)}% cloud over the whole scene)`,
        sourceIds: ['scene-item', 'qa-band'],
        needsVerification: false,
      },
      {
        term: 'Cloud %',
        // The same definition as the Sentinel-2 card, so the two sensors' figures compare.
        value:
          "the share of this area's pixels the pixel quality band calls cloud: certain (high-confidence cloud, bit 3; high-confidence cirrus, bit 2; hatched on the map) plus possible (dilated cloud, bit 1; dotted)",
        sourceIds: ['qa-band', VERIFIED_SOURCES.landsatQaPixelBits.id],
        needsVerification: false,
      },
      {
        term: 'Paired with',
        value: `the Sentinel-2 scene on the cards, taken ${formatTimeGap(-pairing.gapDays)}: the nearest Tier 1 Landsat pass covering this area`,
        sourceIds: ['scene-search', 'selection-rules'],
        needsVerification: false,
      },
      {
        term: 'Cloud mask',
        value:
          "Hatched (not observed) where the pixel quality band (QA_PIXEL, 30 m) marks fill (bit 0), high-confidence cloud (bit 3), high-confidence cirrus (bit 2) or high-confidence cloud shadow (bit 4); dotted (uncertain: the band isn't sure) where it marks dilated cloud (bit 1)",
        sourceIds: ['qa-band', VERIFIED_SOURCES.landsatQaPixelBits.id],
        needsVerification: false,
      },
      {
        term: 'Licence',
        value: `${usgsImageCredit(satelliteName)} (public domain)`,
        sourceIds: [VERIFIED_SOURCES.usgsDataCitation.id],
        needsVerification: false,
      },
      {
        term: 'Cannot see',
        value: `through clouds (OLI is an optical sensor), or anything smaller than one ${LANDSAT_PIXEL_METERS} m pixel, nine times the area of a Sentinel-2 pixel`,
        sourceIds: ['scene-item'],
        needsVerification: false,
      },
      {
        term: 'Known biases',
        value:
          "This mask marks only high-confidence cloud, so Landsat's gaps are undercounted here compared with Sentinel-2. The scene is chosen to match a Sentinel-2 date, not for Landsat's own clarity",
        sourceIds: [VERIFIED_SOURCES.landsatQaPixelBits.id, 'selection-rules'],
        needsVerification: false,
      },
    ],
    sources: [
      {
        id: 'collection',
        label: `Planetary Computer STAC collection ${manifest.collection}`,
        url: `${manifest.stacApiUrl}/collections/${manifest.collection}`,
      },
      {
        id: 'scene-item',
        label: `STAC item ${scene.sceneId} (platform, instruments, path/row, 30 m bands, cloud cover)`,
        url: scene.stacItemUrl,
      },
      {
        id: 'qa-band',
        label: `Pixel quality band (QA_PIXEL) of ${scene.sceneId}, read over the demo area at build time (needs a Planetary Computer token to open)`,
        url: scene.qaPixelUrl,
      },
      {
        id: 'scene-search',
        label: `Build-time STAC search over the demo area, ${formatSceneDate(manifest.generatedAt)}`,
        url: manifest.stacApiUrl,
      },
      {
        id: 'selection-rules',
        label: 'This project’s pairing rules (scripts/pair-scenes.ts)',
      },
      VERIFIED_SOURCES.landsatQaPixelBits,
      VERIFIED_SOURCES.usgsDataCitation,
    ],
  })
}
