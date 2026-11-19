import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/design-system/components/ui/tooltip'
import { AirQualityControls } from '@/features/layers/AirQualityControls'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { AUGUST_SCENE_ID, MARCH_SCENE_ID, makeAirQualityManifest } from '@/test/air-quality-fixture'

const august = { sceneId: AUGUST_SCENE_ID, acquiredAt: '2026-08-08T10:26:10.329Z' }
const march = { sceneId: MARCH_SCENE_ID, acquiredAt: '2026-03-23T10:16:09.775Z' }

function renderControls(onVisibilityChange = vi.fn(), image = august) {
  render(
    <TooltipProvider>
      <AirQualityControls
        image={image}
        isVisible={false}
        onVisibilityChange={onVisibilityChange}
        manifest={makeAirQualityManifest()}
      />
    </TooltipProvider>,
  )
  return onVisibilityChange
}

describe('AirQualityControls', () => {
  beforeEach(() => {
    useLayerUiStore.setState({
      openLayerDetails: {},
      selectedStationId: null,
      popupStationId: null,
      stationRevealRequest: null,
    })
  })

  it('leads with how many stations reported on the date and how much their reach covers', () => {
    renderControls()
    expect(
      screen.getByText(
        /^2 of 2 stations reported PM2\.5 on 08 Aug 2026\. Their assumed 1 km reach covers \d+% of the area\.$/,
      ),
    ).toBeInTheDocument()
  })

  it('follows the date: a station silent then is counted out and said to be silent', async () => {
    const user = userEvent.setup()
    renderControls(vi.fn(), march)
    expect(
      screen.getByText(/^1 of 2 stations reported PM2\.5 on 23 Mar 2026\./),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Air-quality stations data card' }))
    const [, sensorRow] = within(
      screen.getByRole('region', { name: 'Stations, nearest first' }),
    ).getAllByRole('listitem')
    expect(sensorRow).toHaveTextContent('Silent on 23 Mar 2026: no PM2.5 that day')
  })

  it('switches the layer on', async () => {
    const user = userEvent.setup()
    const handleChange = renderControls()
    await user.click(screen.getByRole('switch', { name: 'Air-quality stations' }))
    // The switch also passes its event details; the first argument is the new state.
    expect(handleChange.mock.calls[0]?.[0]).toBe(true)
  })

  it('lists every station in the data card, naming sensors by their maker only', async () => {
    const user = userEvent.setup()
    renderControls()
    await user.click(screen.getByRole('button', { name: 'Air-quality stations data card' }))

    const list = screen.getByRole('region', { name: 'Stations, nearest first' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Berlin Example Monitor')
    expect(items[0]).toHaveTextContent('Monitor · Inside the study area')
    expect(items[0]).toHaveTextContent('PM2.5 12.4 µg/m³ · hourly, 10:00–11:00 UTC')
    expect(items[1]).toHaveTextContent('Sensor (AirGradient)')
    expect(items[1]).toHaveTextContent('Sensor, less precise than a monitor · 1.2 km away')
    expect(list).not.toHaveTextContent('Backyard on Example Street')
  })

  it('marks the station selected on the map as the current row', async () => {
    useLayerUiStore.getState().revealStationInPanel(2)
    renderControls()
    const list = await screen.findByRole('region', { name: 'Stations, nearest first' })
    const [monitorRow, sensorRow] = within(list).getAllByRole('listitem')
    expect(sensorRow).toHaveAttribute('aria-current', 'true')
    expect(monitorRow).not.toHaveAttribute('aria-current')
  })
})
