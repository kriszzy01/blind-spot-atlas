import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type LegendImagery, MapLegend } from '@/features/map/MapLegend'

const noMask = { hasNoData: false, hasLowConfidence: false }
const sentinel2: LegendImagery = {
  sensorName: 'Sentinel-2',
  pixelMeters: 10,
  // Older than 30 days on any date after September 2026: shown as stale.
  acquiredAt: '2026-08-08T10:26:10Z',
}

describe('MapLegend', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts collapsed on small screens, so the map stays visible', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: true, media: query })),
    )
    render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )

    expect(screen.queryByRole('region', { name: 'Map legend' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Map legend' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('starts open and collapses on button press', () => {
    render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )

    expect(screen.getByRole('region', { name: 'Map legend' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Map legend' }))
    expect(screen.queryByRole('region', { name: 'Map legend' })).not.toBeInTheDocument()
  })

  it('lists the entries matching what is on the map', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={null}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.queryByText(/^Sentinel-2 · 10 m/)).not.toBeInTheDocument()
    expect(screen.getByText('Study area')).toBeInTheDocument()
    expect(screen.queryByText('One square = one 10 m pixel')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.getByText(/^Sentinel-2 · 10 m ·/)).toBeInTheDocument()
    expect(screen.getByText('One square = one 10 m pixel')).toBeInTheDocument()
  })

  it('keys the stations and their assumed reach only while they are on', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.queryByText('Air quality')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
        airQualityReach="1 km"
      />,
    )
    expect(screen.getByText('Monitor')).toBeInTheDocument()
    expect(screen.getByText('Sensor')).toBeInTheDocument()
    expect(screen.getByText('Assumed 1 km reach')).toBeInTheDocument()
    expect(screen.getByText("Outside the rings, air isn't measured.")).toBeInTheDocument()
  })

  it('keys the wildlife squares, with their window and what an empty square means', () => {
    render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
        gbifWindowLabel="Within 15 days of 08 Aug 2026"
      />,
    )
    expect(screen.getByText(/^1 · 2–9 · 10\+/)).toBeInTheDocument()
    expect(
      screen.getByText('Within 15 days of 08 Aug 2026. No square: no records, not no wildlife.'),
    ).toBeInTheDocument()
  })

  it('names the gaps on the ground, with their shares, only in the Blind spots view', () => {
    const groundGaps = {
      airNotMeasuredPercent: 88,
      wildlifeNoRecordsPercent: 86,
      isRecentWindow: true,
    }
    const { rerender } = render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
        groundGaps={groundGaps}
      />,
    )
    expect(screen.queryByText('Not measured on the ground')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
        groundGaps={groundGaps}
        isBlindSpotsView
      />,
    )
    expect(screen.getByText('Not measured on the ground')).toBeInTheDocument()
    expect(screen.getByText(/^Air not measured/)).toHaveTextContent(
      'Air not measured · 88% of the area',
    )
    expect(screen.getByText(/^No wildlife records published for this window/)).toHaveTextContent(
      'No wildlife records published for this window · 86%',
    )
    expect(screen.getByText(/Recent records are still being published/)).toBeInTheDocument()
  })

  it('names out of range and the note filter only in the Blind spots view', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations
      />,
    )
    expect(screen.queryByText(/Out of range/)).not.toBeInTheDocument()
    expect(screen.queryByText('Only notes flagged as blind spots.')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations
        isBlindSpotsView
      />,
    )
    expect(screen.getByText(/Out of range/)).toHaveTextContent('Out of range · outside it')
    expect(screen.getByText('Only notes flagged as blind spots.')).toBeInTheDocument()
  })

  it("shows the image's age beside the sensor, styled as stale past 30 days", () => {
    render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )

    // The stale meaning is in text too (for screen readers), not only in the badge's colour.
    const age = screen.getByText(/^\d+ days old$/)
    expect(age).toHaveTextContent(/^\d+ days old, older than 30 days$/)
    expect(age).toHaveClass('bg-(--grammar-stale-badge-background)')
  })

  it('explains the mask grammars only when they are on the map', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.queryByRole('heading', { name: 'Gaps in this image' })).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={{ hasNoData: true, hasLowConfidence: true }}
        hasAnnotations={false}
      />,
    )
    const gaps = screen.getByRole('heading', { name: 'Gaps in this image' }).parentElement
    expect(gaps).toHaveTextContent('Not observed · cloud, shadow')
    expect(gaps).toHaveTextContent("Uncertain · band isn't sure")
  })

  it('names every note kind next to its badge only when notes are on the map', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={null}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.queryByRole('heading', { name: 'Notes' })).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={null}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations
      />,
    )
    for (const kindLabel of [
      'Measurement',
      'Interpretation',
      'Situated knowledge',
      'Speculation',
    ]) {
      expect(screen.getByText(kindLabel)).toBeInTheDocument()
    }
  })
})
