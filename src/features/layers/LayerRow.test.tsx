import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/design-system/components/ui/tooltip'
import { LayerRow } from '@/features/layers/LayerRow'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'

function renderRow(withDetails: boolean) {
  return render(
    <LayerRow
      layerId="test-layer"
      title="Test layer"
      description="A test"
      sourceName="TestSource"
      isVisible
      onVisibilityChange={() => {}}
    >
      {withDetails ? <p>Data card content</p> : null}
    </LayerRow>,
  )
}

describe('LayerRow', () => {
  beforeEach(() => {
    useLayerUiStore.setState({ openLayerDetails: {} })
  })

  it('shows title, description and the source badge', () => {
    renderRow(false)

    expect(screen.getByText('Test layer')).toBeInTheDocument()
    expect(screen.getByText('A test')).toBeInTheDocument()
    expect(screen.getByText('TestSource')).toBeInTheDocument()
  })

  it('hides the details toggle when there is no data card', () => {
    renderRow(false)

    expect(screen.queryByRole('button', { name: 'Test layer data card' })).not.toBeInTheDocument()
  })

  it('hints "Show data card" on hover, then "Hide data card" once open', async () => {
    const user = userEvent.setup()
    render(
      <TooltipProvider>
        <LayerRow
          layerId="test-layer"
          title="Test layer"
          description="A test"
          sourceName="TestSource"
          isVisible
          onVisibilityChange={() => {}}
        >
          <p>Data card content</p>
        </LayerRow>
      </TooltipProvider>,
    )
    const toggle = screen.getByRole('button', { name: 'Test layer data card' })

    await user.hover(toggle)
    expect(await screen.findByText('Show data card')).toBeInTheDocument()

    // Clicking dismisses the tooltip, as tooltips do; the next hover shows the new action.
    await user.click(toggle)
    await user.unhover(toggle)
    await user.hover(toggle)
    expect(await screen.findByText('Hide data card')).toBeInTheDocument()
  })

  it('expands and collapses the data card with aria state', () => {
    renderRow(true)

    const toggle = screen.getByRole('button', { name: 'Test layer data card' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Data card content')).not.toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Data card content')).toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Data card content')).not.toBeInTheDocument()
  })
})
