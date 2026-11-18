import { describe, expect, it } from 'vitest'
import { describePassRate } from '@/features/layers/data-card-sources'
import { findSentinel2Scene } from '@/features/layers/scene-manifest'
import { buildSentinel2DataCard } from '@/features/layers/sentinel2-data-card'

describe('describePassRate', () => {
  it('derives the pass rate from the manifest instead of a quoted revisit time', () => {
    const passes = describePassRate({
      searchPeriod: { start: '2025-11-16T00:00:00.000Z', end: '2026-11-16T00:00:00.000Z' },
      scenesCoveringArea: 209,
    })

    expect(passes).toBe('209 over this area in the last 12 months (~every 1.7 days)')
  })
})

describe('buildSentinel2DataCard', () => {
  const dataCard = buildSentinel2DataCard(findSentinel2Scene(undefined))

  it('cites a source for every claim, with nothing left unverified', () => {
    expect(dataCard.fields.filter((field) => field.needsVerification)).toEqual([])
    for (const field of dataCard.fields) {
      expect(field.sourceIds.length).toBeGreaterThan(0)
    }
  })

  it('defines cloud % as certain plus possible, like the Landsat card', () => {
    const cloudDefinition = dataCard.fields.find((field) => field.term === 'Cloud %')

    expect(cloudDefinition?.value).toMatch(/certain .* plus possible/)
    expect(cloudDefinition?.sourceIds).toContain('scene-classification')
  })

  it('uses the Copernicus notice for modified data, citing the legal notice', () => {
    const licence = dataCard.fields.find((field) => field.term === 'Licence')

    expect(licence?.value).toMatch(/^Contains modified Copernicus Sentinel data \d{4}/)
    expect(licence?.sourceIds).toEqual(['copernicus-legal-notice'])
  })

  it('links the exact STAC item of the scene on screen', () => {
    const scene = findSentinel2Scene(undefined)
    const sceneSource = dataCard.sources.find((source) => source.id === 'scene-item')

    expect(sceneSource?.url).toBe(scene.stacItemUrl)
  })
})
