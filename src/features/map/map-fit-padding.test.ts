import { describe, expect, it } from 'vitest'
import { initialFitPadding } from '@/features/map/map-fit-padding'

describe('initialFitPadding', () => {
  it('clears the toolbar and the bottom-left controls on desktop', () => {
    expect(
      initialFitPadding({
        isSmallScreen: false,
        viewportWidth: 1440,
        viewportHeight: 900,
        mapTop: 48,
      }),
    ).toEqual({ top: 56, bottom: 76, left: 40, right: 40 })
  })

  it('clears the toolbar and the lowered sheet on phones', () => {
    expect(
      initialFitPadding({
        isSmallScreen: true,
        viewportWidth: 390,
        viewportHeight: 844,
        mapTop: 48,
      }),
    ).toEqual({ top: 56, bottom: 80, left: 16, right: 16 })
  })

  it('leaves room for the stacked toolbar on very narrow screens', () => {
    expect(
      initialFitPadding({
        isSmallScreen: true,
        viewportWidth: 320,
        viewportHeight: 800,
        mapTop: 52,
      }).top,
    ).toBe(92)
  })

  it('falls back to small insets rather than squeezing the area into nothing', () => {
    expect(
      initialFitPadding({
        isSmallScreen: true,
        viewportWidth: 390,
        viewportHeight: 300,
        mapTop: 48,
      }),
    ).toEqual({ top: 40, bottom: 40, left: 16, right: 16 })
  })
})
