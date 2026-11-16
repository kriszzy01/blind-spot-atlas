/**
 * Project-wide constants. Rename the project here and nowhere else.
 */
export const APP_NAME = 'Blind Spot Atlas'

export const APP_TAGLINE = 'Most maps hide their gaps. This one shows them first.'

/**
 * Demo area: Tempelhofer Feld plus surroundings, Berlin (~4 × 4 km).
 * Order: [west, south, east, north] in WGS84 degrees.
 */
export const DEMO_BBOX = [13.37, 52.46, 13.43, 52.49] as const

export type BoundingBox = readonly [west: number, south: number, east: number, north: number]
