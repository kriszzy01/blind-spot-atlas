import { describe, expect, it } from 'vitest'
import { buildAirQualityDataCard } from '@/features/layers/air-quality-data-card'
import { airQualityManifest } from '@/features/layers/openaq-stations'
import { makeAirQualityManifest } from '@/test/air-quality-fixture'

describe('buildAirQualityDataCard', () => {
  const dataCard = buildAirQualityDataCard(makeAirQualityManifest())
  /** A field's text with units' non-breaking spaces as plain spaces. */
  const field = (term: string) => {
    const found = dataCard.fields.find((each) => each.term === term)
    return found ? { ...found, value: found.value.replace(/\u00a0/g, ' ') } : undefined
  }

  it('cites a source for every claim, with nothing left unverified', () => {
    expect(dataCard.fields.filter((each) => each.needsVerification)).toEqual([])
    for (const each of dataCard.fields) {
      expect(each.sourceIds.length).toBeGreaterThan(0)
    }
  })

  it('calls the ring our simplification and says how much of the area is left unmeasured', () => {
    expect(field('Assumed reach')?.value).toMatch(
      /^a fixed 1 km ring around each station, our simplification, not a property of the station\. \d+% of the study area lies inside a ring; the rest is not measured at all$/,
    )
  })

  it('grounds the real reach in the EU siting rules', () => {
    expect(field('Real reach')?.value).toContain('a street segment of at least 100 m')
    expect(field('Real reach')?.sourceIds).toContain('eu-siting')
  })

  it("credits each licence's sources as OpenAQ lists them", () => {
    expect(field('Licence')?.value).toBe(
      'credit OpenAQ and each original source. As OpenAQ lists them: ODC-BY (Unknown Governmental Organization); CC BY 4.0 (Alex)',
    )
  })

  it('counts the stations left off the map', () => {
    expect(field('Stations')?.value).toBe(
      '1 inside the study area, 1 more within 2 km, reporting in the last 12 months; 3 silent for over 12 months left off the map',
    )
  })

  it('says where the stations cluster', () => {
    // The monitor sits exactly on the middle, so only the sensor counts as east of it.
    expect(field('Known biases')?.value).toContain("1 of 2 lie east of the study area's middle")
  })

  it('builds from the committed snapshot', () => {
    expect(() => buildAirQualityDataCard(airQualityManifest)).not.toThrow()
  })
})
