import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/design-system/components/ui/tooltip'
import { GbifControls } from '@/features/layers/GbifControls'
import type { GbifManifestState } from '@/features/layers/gbif-records'
import { GBIF_LAYER_ID, useLayerUiStore } from '@/features/layers/layer-ui-store'
import { gbifManifest } from '@/test/gbif-fixture'

// The busiest window in the committed snapshot: it has more than ten squares.
const [busiestWindow] = gbifManifest.windows.toSorted(
  (first, second) => second.cells.length - first.cells.length,
)
if (!busiestWindow) throw new Error('The GBIF snapshot has no windows')
const image = {
  sceneId: busiestWindow.sceneId,
  acquiredAt: `${busiestWindow.firstDay}T10:00:00.000Z`,
}

function renderControls(
  isVisible = true,
  manifestState: GbifManifestState = { status: 'ready', manifest: gbifManifest },
) {
  const onShowSquareOnMap = vi.fn()
  render(
    <TooltipProvider>
      <GbifControls
        isVisible={isVisible}
        onVisibilityChange={vi.fn()}
        image={image}
        onShowSquareOnMap={onShowSquareOnMap}
        manifestState={manifestState}
      />
    </TooltipProvider>,
  )
  return onShowSquareOnMap
}

describe('GbifControls', () => {
  beforeEach(() => {
    useLayerUiStore.setState({
      openLayerDetails: { [GBIF_LAYER_ID]: true },
      selectedSquareIndex: null,
      popupSquareIndex: null,
      squareFocusRequest: null,
    })
  })

  it('says the records are loading, or could not load, and keeps the switch meanwhile', () => {
    renderControls(false, { status: 'loading' })
    expect(screen.getByText('Loading wildlife records…')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Wildlife records' })).toBeEnabled()
    expect(screen.queryByRole('region', { name: 'Busiest squares' })).not.toBeInTheDocument()
  })

  it('lists the ten busiest squares, busiest first, each opening its square on the map', async () => {
    const user = userEvent.setup()
    const onShowSquareOnMap = renderControls()
    const list = screen.getByRole('region', { name: 'Busiest squares' })
    const squareButtons = within(list).getAllByRole('button')
    expect(squareButtons).toHaveLength(10)
    const counts = squareButtons.map((button) => Number(button.textContent?.match(/^\d+/)?.[0]))
    expect(counts).toEqual(counts.toSorted((first, second) => second - first))
    await user.click(squareButtons[0] as HTMLElement)
    expect(onShowSquareOnMap).toHaveBeenCalledOnce()
  })

  it('gives a selected square outside the busiest its own row, for "More in panel" to land on', () => {
    if (!busiestWindow) throw new Error('No window')
    const quietest = busiestWindow.cells.toSorted(
      (first, second) => first.recordCount - second.recordCount,
    )[0]
    if (!quietest) throw new Error('No squares')
    const quietestIndex = quietest.row * gbifManifest.columnCount + quietest.column
    useLayerUiStore.getState().revealSquareInPanel(quietestIndex)
    renderControls()
    const selected = screen.getByRole('region', { name: 'Selected square' })
    const row = within(selected).getByRole('button')
    expect(row).toHaveAttribute('aria-current', 'true')
    expect(row.closest('li')).toHaveAttribute('data-square-index', String(quietestIndex))
  })

  it('needs the layer on to show a square, and says so', () => {
    renderControls(false)
    const list = screen.getByRole('region', { name: 'Busiest squares' })
    expect(within(list).getAllByRole('button')[0]).toBeDisabled()
    expect(list).toHaveTextContent('Switch the layer on to see a square on the map.')
  })
})
