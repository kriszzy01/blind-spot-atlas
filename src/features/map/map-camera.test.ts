import { describe, expect, it } from 'vitest'
import { DEMO_BBOX } from '@/app/config'
import {
  cameraFromSearch,
  expandBoundingBox,
  MAP_MAX_ZOOM,
  mapSearchSchema,
  roundCameraForUrl,
} from '@/features/map/map-camera'

describe('mapSearchSchema', () => {
  it('keeps a valid camera inside the demo area', () => {
    const parsedSearch = mapSearchSchema.parse({ lng: 13.4, lat: 52.475, zoom: 14 })

    expect(parsedSearch).toEqual({ lng: 13.4, lat: 52.475, zoom: 14 })
  })

  it.each([
    ['a non-numeric zoom', { lng: 13.4, lat: 52.475, zoom: 'abc' }, 'zoom'],
    ['a zoom past the maximum', { lng: 13.4, lat: 52.475, zoom: MAP_MAX_ZOOM + 1 }, 'zoom'],
    ['a longitude outside the pan area', { lng: 2.35, lat: 52.475, zoom: 14 }, 'lng'],
    ['a latitude outside the pan area', { lng: 13.4, lat: 48.85, zoom: 14 }, 'lat'],
  ])('drops %s instead of throwing', (_description, rawSearch, droppedKey) => {
    const parsedSearch = mapSearchSchema.parse(rawSearch)

    expect(parsedSearch[droppedKey as keyof typeof parsedSearch]).toBeUndefined()
  })
})

describe('cameraFromSearch', () => {
  it('returns undefined unless lng, lat and zoom are all present', () => {
    expect(cameraFromSearch({})).toBeUndefined()
    expect(cameraFromSearch({ lng: 13.4, lat: 52.475 })).toBeUndefined()
    expect(cameraFromSearch({ lng: 13.4, lat: 52.475, zoom: 14 })).toEqual({
      lng: 13.4,
      lat: 52.475,
      zoom: 14,
    })
  })
})

describe('roundCameraForUrl', () => {
  it('rounds coordinates to 5 decimals and zoom to 2', () => {
    expect(roundCameraForUrl({ lng: 13.4012345678, lat: 52.4756789, zoom: 13.98765 })).toEqual({
      lng: 13.40123,
      lat: 52.47568,
      zoom: 13.99,
    })
  })
})

describe('expandBoundingBox', () => {
  it('grows every side by the given fraction of the box size', () => {
    const [west, south, east, north] = expandBoundingBox(DEMO_BBOX, 0.5)
    const [demoWest, demoSouth, demoEast, demoNorth] = DEMO_BBOX

    expect(west).toBeCloseTo(demoWest - (demoEast - demoWest) / 2)
    expect(south).toBeCloseTo(demoSouth - (demoNorth - demoSouth) / 2)
    expect(east).toBeCloseTo(demoEast + (demoEast - demoWest) / 2)
    expect(north).toBeCloseTo(demoNorth + (demoNorth - demoSouth) / 2)
  })
})
