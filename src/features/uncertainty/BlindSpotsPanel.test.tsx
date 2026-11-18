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
    expect(screen.getByText('22% cloud · 3% shadow in this image')).toBeInTheDocument()
    expect(screen.getByText('Everything outside the study area')).toBeInTheDocument()
    expect(screen.getByText('2 notes')).toBeInTheDocument()

    rerender(
      <BlindSpotsPanel isOn={false} onChange={() => {}} imageCover={null} flaggedNoteCount={0} />,
    )
    expect(screen.getByText('Imagery is off')).toBeInTheDocument()
    expect(screen.getByText(/Flag a blind spot here/)).toBeInTheDocument()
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
