import { describe, expect, it } from 'vitest'
import {
  classifyLandsatQaPixel,
  classifySentinel2Scl,
  maskRectangles,
  OUTSIDE_AREA,
  summarizeAreaCover,
  undoHorizontalPredictor,
} from './quality-mask.ts'

// Grid codes match maskCategories order: 1 no-data, 2 cloud, 3 cirrus, 4 shadow,
// 5 cloud-uncertain, 6 unclassified; 0 is clear and -1 is outside the area.
const NO_DATA = 1
const CLOUD = 2
const CIRRUS = 3
const SHADOW = 4
const UNCERTAIN = 5
const UNCLASSIFIED = 6

describe('classifySentinel2Scl', () => {
  it('maps SCL classes to mask categories, including saturated pixels as no data', () => {
    expect(classifySentinel2Scl(0)).toBe('no-data')
    expect(classifySentinel2Scl(1)).toBe('no-data')
    expect(classifySentinel2Scl(3)).toBe('shadow')
    expect(classifySentinel2Scl(8)).toBe('cloud-uncertain')
    expect(classifySentinel2Scl(7)).toBe('unclassified')
    expect(classifySentinel2Scl(9)).toBe('cloud')
    expect(classifySentinel2Scl(10)).toBe('cirrus')
    expect(classifySentinel2Scl(4)).toBeNull() // vegetation
  })
})

describe('classifyLandsatQaPixel', () => {
  const bits = (...setBits: number[]) => setBits.reduce((value, bit) => value | (1 << bit), 0)

  it('reads the flags with no-data, cloud, cirrus, shadow, dilated precedence', () => {
    expect(classifyLandsatQaPixel(bits(0))).toBe('no-data')
    expect(classifyLandsatQaPixel(bits(1, 3))).toBe('cloud')
    expect(classifyLandsatQaPixel(bits(2))).toBe('cirrus')
    expect(classifyLandsatQaPixel(bits(4))).toBe('shadow')
    expect(classifyLandsatQaPixel(bits(1))).toBe('cloud-uncertain')
    expect(classifyLandsatQaPixel(bits(6))).toBeNull() // clear
  })
})

describe('summarizeAreaCover', () => {
  const grid = [CLOUD, CIRRUS, SHADOW, UNCERTAIN, NO_DATA, 0, 0, 0, 0, 0, OUTSIDE_AREA]

  it('counts only pixels inside the area, and shadow separately from cloud', () => {
    expect(summarizeAreaCover(grid, false)).toEqual({
      cloudPercent: 20,
      shadowPercent: 10,
      lowConfidencePercent: 10,
      unclassifiedPercent: 0,
      noDataPercent: 10,
    })
  })

  it('reports unclassified pixels on their own, never as cloud', () => {
    const withUnclassified = [CLOUD, UNCLASSIFIED, UNCLASSIFIED, 0, 0, 0, 0, 0, 0, 0]
    const cover = summarizeAreaCover(withUnclassified, true)

    expect(cover.unclassifiedPercent).toBe(20)
    expect(cover.cloudPercent).toBe(10)
  })

  it('counts medium-probability cloud as cloud for Sentinel-2', () => {
    expect(summarizeAreaCover(grid, true).cloudPercent).toBe(30)
  })
})

describe('maskRectangles', () => {
  it('merges runs along rows and identical runs down columns, by category', () => {
    // 4 × 3 grid: a 2 × 2 cloud block, one shadow pixel, one cloud pixel below a gap.
    const grid = [CLOUD, CLOUD, 0, SHADOW, CLOUD, CLOUD, 0, 0, 0, 0, 0, CLOUD]
    const rectangles = maskRectangles(grid, 4, 3)

    expect(rectangles).toEqual(
      expect.arrayContaining([
        { category: 'cloud', firstColumn: 0, lastColumn: 1, firstRow: 0, lastRow: 1 },
        { category: 'shadow', firstColumn: 3, lastColumn: 3, firstRow: 0, lastRow: 0 },
        { category: 'cloud', firstColumn: 3, lastColumn: 3, firstRow: 2, lastRow: 2 },
      ]),
    )
    expect(rectangles).toHaveLength(3)
  })

  it('ignores clear and outside-area pixels', () => {
    expect(maskRectangles([0, OUTSIDE_AREA, 0, OUTSIDE_AREA], 2, 2)).toEqual([])
  })
})

describe('undoHorizontalPredictor', () => {
  it('turns left-differences back into values, row by row', () => {
    const samples = new Uint8Array([9, 0, 1, 3, 0, 0])
    undoHorizontalPredictor(samples, 3, 2)
    expect([...samples]).toEqual([9, 9, 10, 3, 3, 3])
  })

  it('wraps like the stored integer type does', () => {
    const samples = new Uint8Array([250, 10])
    undoHorizontalPredictor(samples, 2, 1)
    expect([...samples]).toEqual([250, 4])
  })
})
