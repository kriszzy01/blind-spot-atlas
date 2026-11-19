import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { StationPopup } from '@/features/layers/StationPopup'
import { eastSensor, makeStation } from '@/test/air-quality-fixture'

const diamondAnchor = {
  getBoundingClientRect: () => DOMRect.fromRect({ x: 200, y: 200, width: 0, height: 0 }),
}

function renderPopup(station = makeStation()) {
  const handlers = { onClose: vi.fn(), onZoomToReach: vi.fn(), onMoreInPanel: vi.fn() }
  render(
    <StationPopup
      station={station}
      anchor={diamondAnchor}
      finalFocus={createRef<HTMLElement>()}
      {...handlers}
    />,
  )
  return handlers
}

describe('StationPopup', () => {
  it('names the station, its kind, distance, pollutants and last reading', async () => {
    renderPopup()
    const popup = await screen.findByRole('dialog', { name: 'Berlin Example Monitor' })
    expect(popup).toHaveTextContent('Monitor · Inside the study area')
    expect(popup).toHaveTextContent('Measures NO₂, PM10 · last reading 19 Nov 2026')
  })

  it('names a sensor by its maker only', async () => {
    renderPopup(eastSensor)
    expect(
      await screen.findByRole('dialog', { name: 'Sensor (AirGradient)' }),
    ).not.toHaveTextContent('Backyard on Example Street')
  })

  it('zooms to the reach, opens the panel and closes on request', async () => {
    const user = userEvent.setup()
    const handlers = renderPopup()
    await user.click(await screen.findByRole('button', { name: 'Zoom to reach' }))
    expect(handlers.onZoomToReach).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'More in panel' }))
    expect(handlers.onMoreInPanel).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Close station' }))
    expect(handlers.onClose).toHaveBeenCalled()
  })
})
