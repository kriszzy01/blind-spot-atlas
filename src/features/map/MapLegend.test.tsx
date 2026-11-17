import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type LegendImagery, MapLegend } from '@/features/map/MapLegend'

const noMask = { hasNoData: false, hasLowConfidence: false }
const sentinel2: LegendImagery = {
  sensorName: 'Sentinel-2',
  sourceName: 'Copernicus',
  pixelMeters: 10,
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
    expect(screen.queryByText('Sentinel-2 true colour')).not.toBeInTheDocument()
    expect(screen.getByText('Atlas boundary')).toBeInTheDocument()
    expect(screen.queryByText('Enlarged pixels')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.getByText('Sentinel-2 true colour')).toBeInTheDocument()
    expect(screen.getByText('Enlarged pixels')).toBeInTheDocument()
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
    expect(screen.queryByText('Not observed')).not.toBeInTheDocument()
    expect(screen.queryByText('Possibly cloud')).not.toBeInTheDocument()

    rerender(
      <MapLegend
        activeImagery={sentinel2}
        arePixelsEnlarged={false}
        maskGrammar={{ hasNoData: true, hasLowConfidence: true }}
        hasAnnotations={false}
      />,
    )
    expect(screen.getByText('Not observed')).toBeInTheDocument()
    expect(screen.getByText('Possibly cloud')).toBeInTheDocument()
  })

  it('names every note kind next to its shape only when notes are on the map', () => {
    const { rerender } = render(
      <MapLegend
        activeImagery={null}
        arePixelsEnlarged={false}
        maskGrammar={noMask}
        hasAnnotations={false}
      />,
    )
    expect(screen.queryByText('Notes, by kind')).not.toBeInTheDocument()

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
