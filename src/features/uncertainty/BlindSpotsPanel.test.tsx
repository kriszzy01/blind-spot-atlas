import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BlindSpotsPanel } from '@/features/uncertainty/BlindSpotsPanel'

const partlyCloudy = {
  cloudPercent: 22.4,
  shadowPercent: 3.2,
  lowConfidencePercent: 5,
  noDataPercent: 0,
}

describe('BlindSpotsPanel', () => {
  it('names each kind of blind spot with what it covers now', () => {
    const { rerender } = render(
      <BlindSpotsPanel
        isOn={false}
        onChange={() => {}}
        imageCover={{ areaCover: partlyCloudy, sensor: 'sentinel2' }}
        flaggedNoteCount={2}
      />,
    )
    // 22% cloud splits into 17% certain (hatched) and 5% possible (dotted), as on the map.
    expect(screen.getByText('17% cloud · 3% shadow in this image')).toBeInTheDocument()
    expect(
      screen.getByText('5% in this image. The quality band itself is unsure.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Everything outside the study area (the dashed line)'),
    ).toBeInTheDocument()
    expect(screen.getByText('2 notes')).toBeInTheDocument()

    rerender(
      <BlindSpotsPanel isOn={false} onChange={() => {}} imageCover={null} flaggedNoteCount={0} />,
    )
    expect(screen.getAllByText('Imagery is off')).toHaveLength(2)
    expect(screen.getByText(/^No places flagged yet\..*Flag a blind spot here/)).toBeInTheDocument()
  })

  it('says 0% rather than hiding a row when the image is clear', () => {
    const clear = { cloudPercent: 0, shadowPercent: 0, lowConfidencePercent: 0, noDataPercent: 0 }
    render(
      <BlindSpotsPanel
        isOn
        onChange={() => {}}
        imageCover={{ areaCover: clear, sensor: 'landsat' }}
        flaggedNoteCount={1}
      />,
    )

    expect(screen.getByText('0% in this image')).toBeInTheDocument()
    expect(
      screen.getByText('0% in this image. The quality band itself is unsure.'),
    ).toBeInTheDocument()
    expect(screen.getByText('1 note')).toBeInTheDocument()
  })

  it('turns the view on from its labelled switch', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()
    render(
      <BlindSpotsPanel
        isOn={false}
        onChange={handleChange}
        imageCover={{ areaCover: partlyCloudy, sensor: 'sentinel2' }}
        flaggedNoteCount={0}
      />,
    )

    await user.click(screen.getByRole('switch', { name: 'Blind spots view' }))
    // Base UI also passes the event details; only the new state matters.
    expect(handleChange.mock.calls[0]?.[0]).toBe(true)
  })
})
