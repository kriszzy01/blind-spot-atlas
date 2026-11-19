import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '@/app/config'
import {
  airQualityCredit,
  describeStationCounts,
  formatStationDistance,
  shareOfAreaWithinReach,
  stationDisplayName,
} from '@/features/layers/openaq-stations'
import { eastSensor, makeAirQualityManifest, makeStation } from '@/test/air-quality-fixture'

/** Units are joined by non-breaking spaces; compare as plain text. */
const withPlainSpaces = (text: string) => text.replace(/\u00a0/g, ' ')

describe('shareOfAreaWithinReach', () => {
  it('is 0 with no stations: nothing here is measured', () => {
    expect(shareOfAreaWithinReach([], 1000)).toBe(0)
  })

  it('reaches about π r² of the area from a station in its middle', () => {
    // The study area is about 4.1 × 3.3 km, so a 1 km circle covers about 23% of it.
    expect(shareOfAreaWithinReach([makeStation()], 1000, DEMO_BBOX)).toBeCloseTo(0.23, 1)
  })

  it('counts nothing from a station whose reach stops short of the area', () => {
    expect(shareOfAreaWithinReach([eastSensor], 1000)).toBe(0)
  })
})

describe('describeStationCounts', () => {
  it('says how many are inside and how many more are nearby', () => {
    expect(withPlainSpaces(describeStationCounts(makeAirQualityManifest()))).toBe(
      '1 inside the study area, 1 more within 2 km',
    )
  })

  it('names the absence when none are inside, or none at all', () => {
    expect(withPlainSpaces(describeStationCounts(makeAirQualityManifest([eastSensor])))).toBe(
      'None inside the study area; 1 within 2 km',
    )
    expect(withPlainSpaces(describeStationCounts(makeAirQualityManifest([])))).toBe(
      'No station within 2 km of the study area',
    )
  })
})

describe('stationDisplayName', () => {
  it("names monitors, but a sensor only by its maker: its name can point at someone's home", () => {
    expect(stationDisplayName(makeStation())).toBe('Berlin Example Monitor')
    expect(stationDisplayName(eastSensor)).toBe('Sensor (AirGradient)')
  })
})

describe('formatStationDistance', () => {
  it('says inside, metres or kilometres', () => {
    expect(withPlainSpaces(formatStationDistance(makeStation()))).toBe('Inside the study area')
    expect(
      withPlainSpaces(formatStationDistance(makeStation({ distanceToStudyAreaMeters: 57 }))),
    ).toBe('57 m away')
    expect(withPlainSpaces(formatStationDistance(eastSensor))).toBe('1.2 km away')
  })
})

describe('airQualityCredit', () => {
  it('credits OpenAQ and each provider once', () => {
    expect(
      airQualityCredit(makeAirQualityManifest([makeStation(), makeStation(), eastSensor])),
    ).toBe('Air quality: OpenAQ (EEA, AirGradient)')
  })
})
