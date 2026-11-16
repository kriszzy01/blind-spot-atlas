import { describe, expect, it } from 'vitest'
import {
  isSensorPixelVisiblyEnlarged,
  metersPerCssPixel,
  SENTINEL2_PIXEL_METERS,
} from '@/features/layers/sensor-resolution'

const BERLIN_LATITUDE = 52.475

describe('metersPerCssPixel', () => {
  it('matches the 512-pixel-tile scale MapLibre uses', () => {
    // Zoom 0 at the equator: one 512 px tile spans the whole circumference.
    expect(metersPerCssPixel(0, 0)).toBeCloseTo(78_271.517, 2)
    expect(metersPerCssPixel(13, BERLIN_LATITUDE)).toBeCloseTo(5.82, 2)
  })
})

describe('isSensorPixelVisiblyEnlarged', () => {
  it('turns on at about zoom 13.8 for 10 m pixels in Berlin', () => {
    // The default view of the demo area is about zoom 13.4, so it stays quiet there.
    expect(isSensorPixelVisiblyEnlarged(SENTINEL2_PIXEL_METERS, 13.4, BERLIN_LATITUDE)).toBe(false)
    expect(isSensorPixelVisiblyEnlarged(SENTINEL2_PIXEL_METERS, 13.7, BERLIN_LATITUDE)).toBe(false)
    expect(isSensorPixelVisiblyEnlarged(SENTINEL2_PIXEL_METERS, 13.9, BERLIN_LATITUDE)).toBe(true)
    expect(isSensorPixelVisiblyEnlarged(SENTINEL2_PIXEL_METERS, 16, BERLIN_LATITUDE)).toBe(true)
  })

  it('turns on about 1.6 zoom levels sooner for 30 m pixels', () => {
    expect(isSensorPixelVisiblyEnlarged(30, 12.1, BERLIN_LATITUDE)).toBe(false)
    expect(isSensorPixelVisiblyEnlarged(30, 12.3, BERLIN_LATITUDE)).toBe(true)
  })
})
