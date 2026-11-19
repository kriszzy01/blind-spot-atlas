import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/design-system/components/ui/tooltip'
import { AirQualityControls } from '@/features/layers/AirQualityControls'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { makeAirQualityManifest } from '@/test/air-quality-fixture'

function renderControls(onVisibilityChange = vi.fn()) {
  render(
    <TooltipProvider>
      <AirQualityControls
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

  it('leads with how much of the area any station reaches', () => {
    renderControls()
    expect(
      screen.getByText(
        /^1 inside the study area, 1 more within 2 km\. An assumed 1 km reach covers \d+% of the area\.$/,
      ),
    ).toBeInTheDocument()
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
    expect(items[1]).toHaveTextContent('Sensor (AirGradient)')
    expect(items[1]).toHaveTextContent('Sensor · 1.2 km away')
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
