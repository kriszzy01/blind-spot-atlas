import { describe, expect, it } from 'vitest'
import { buildLandsatDataCard } from '@/features/layers/landsat-data-card'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { formatPlatform } from '@/features/layers/scene-format'
import { sceneManifest } from '@/features/layers/scene-manifest'

const partner = sceneManifest.sentinel2Scenes
  .map((scene) => findLandsatPartner(scene.sceneId))
  .find((candidate) => candidate !== null)

describe.runIf(partner)('buildLandsatDataCard', () => {
  if (!partner) return
  const dataCard = buildLandsatDataCard(partner)
  const field = (term: string) => dataCard.fields.find((each) => each.term === term)

  it('cites a source for every claim, with nothing left unverified', () => {
    expect(dataCard.fields.filter((each) => each.needsVerification)).toEqual([])
    for (const each of dataCard.fields) {
      expect(each.sourceIds.length).toBeGreaterThan(0)
    }
  })

  it('defines cloud % as certain plus possible, like the Sentinel-2 card', () => {
    expect(field('Cloud %')?.value).toMatch(/certain .* plus possible \(dilated cloud, bit 1/)
  })

  it("uses USGS's credit line, naming the satellite", () => {
    expect(field('Licence')?.value).toBe(
      `${formatPlatform(partner.scene.platform)} image courtesy of the U.S. Geological Survey (public domain)`,
    )
    expect(field('Licence')?.sourceIds).toEqual(['usgs-citation'])
  })

  it('states the high-confidence-only gap as a finding', () => {
    expect(field('Known biases')?.value).toContain(
      "This mask marks only high-confidence cloud, so Landsat's gaps are undercounted here compared with Sentinel-2.",
    )
  })

  it('links the exact STAC item and quality band of the partner', () => {
    expect(dataCard.sources.find((source) => source.id === 'scene-item')?.url).toBe(
      partner.scene.stacItemUrl,
    )
    expect(dataCard.sources.find((source) => source.id === 'qa-band')?.url).toBe(
      partner.scene.qaPixelUrl,
    )
  })
})
