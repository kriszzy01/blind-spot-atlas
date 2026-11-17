import { describe, expect, it } from 'vitest'
import { findSentinel2Scene, sceneManifest } from '@/features/layers/scene-manifest'
import {
  buildSentinel2DataCard,
  describeSentinel2Passes,
} from '@/features/layers/sentinel2-data-card'

describe('describeSentinel2Passes', () => {
  it('derives the pass rate from the manifest instead of a quoted revisit time', () => {
    const passes = describeSentinel2Passes({
      ...sceneManifest,
      searchPeriod: { start: '2025-11-16T00:00:00.000Z', end: '2026-11-16T00:00:00.000Z' },
      scenesCoveringArea: 209,
    })

    expect(passes).toBe('209 over this area in the last 12 months (~every 1.7 days)')
  })
})

describe('buildSentinel2DataCard', () => {
  const dataCard = buildSentinel2DataCard(findSentinel2Scene(undefined))

  it('cites a source for every claim, and marks the licence and class meanings unverified', () => {
    const unverifiedTerms = dataCard.fields
      .filter((field) => field.needsVerification)
      .map((field) => field.term)

    expect(unverifiedTerms).toEqual(['Cloud mask', 'Licence'])
    for (const field of dataCard.fields.filter((each) => !each.needsVerification)) {
      expect(field.sourceIds.length).toBeGreaterThan(0)
    }
  })

  it('links the exact STAC item of the scene on screen', () => {
    const scene = findSentinel2Scene(undefined)
    const sceneSource = dataCard.sources.find((source) => source.id === 'scene-item')

    expect(sceneSource?.url).toBe(scene.stacItemUrl)
  })
})
