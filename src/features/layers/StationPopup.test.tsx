import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { StationPopup } from '@/features/layers/StationPopup'
import {
  AUGUST_SCENE_ID,
  eastSensor,
  MARCH_SCENE_ID,
  makeStation,
} from '@/test/air-quality-fixture'

const august = { sceneId: AUGUST_SCENE_ID, acquiredAt: '2026-08-08T10:26:10.329Z' }
const march = { sceneId: MARCH_SCENE_ID, acquiredAt: '2026-03-23T10:16:09.775Z' }

const diamondAnchor = {
  getBoundingClientRect: () => DOMRect.fromRect({ x: 200, y: 200, width: 0, height: 0 }),
}

function renderPopup(station = makeStation(), image = august) {
  const handlers = { onClose: vi.fn(), onZoomToReach: vi.fn(), onMoreInPanel: vi.fn() }
  render(
    <StationPopup
      station={station}
      image={image}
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
    expect(popup).toHaveTextContent('PM2.5 12.4 µg/m³ · hourly, 10:00–11:00 UTC')
    expect(popup).toHaveTextContent('Measures NO₂, PM2.5')
  })

  it('names a sensor by its maker only', async () => {
    renderPopup(eastSensor)
    expect(
      await screen.findByRole('dialog', { name: 'Sensor (AirGradient)' }),
    ).not.toHaveTextContent('Backyard on Example Street')
  })

  it('says a station was silent that day, with no reach to zoom to', async () => {
    renderPopup(eastSensor, march)
    const popup = await screen.findByRole('dialog', { name: 'Sensor (AirGradient)' })
    expect(popup).toHaveTextContent('Silent on 23 Mar 2026: no PM2.5 that day')
    expect(popup).toHaveTextContent('Sensor, less precise than a monitor')
    expect(screen.queryByRole('button', { name: 'Zoom to reach' })).not.toBeInTheDocument()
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
