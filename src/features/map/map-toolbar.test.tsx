import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAnnotationUiStore } from '@/features/annotations/annotation-ui-store'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

describe('map toolbar', () => {
  afterEach(() => {
    useAnnotationUiStore.getState().cancelNoteDraft()
  })

  it('keeps the Blind spots button and the panel switch on one URL param', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    const map = await screen.findByRole('region', { name: 'Map' })
    const mapButton = within(map).getByRole('button', { name: /Blind spots/ })
    const panelSwitch = screen.getByRole('switch', { name: 'Blind spots view' })

    await user.click(mapButton)
    await waitFor(() => expect(router.state.location.search).toMatchObject({ blindSpots: true }))
    expect(mapButton).toHaveAttribute('aria-pressed', 'true')
    expect(panelSwitch).toHaveAttribute('aria-checked', 'true')

    await user.click(panelSwitch)
    await waitFor(() => expect(mapButton).toHaveAttribute('aria-pressed', 'false'))
    expect(router.state.location.search).not.toHaveProperty('blindSpots')
  })

  it('starts the crosshair flow from the labelled "Add a note" on the map', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const map = await screen.findByRole('region', { name: 'Map' })

    await user.click(within(map).getByRole('button', { name: 'Add a note' }))

    expect(useAnnotationUiStore.getState().noteDraft?.stage).toBe('placing')
    // While a note is being placed, the map's button steps aside for the placement bar.
    expect(within(map).queryByRole('button', { name: 'Add a note' })).not.toBeInTheDocument()
  })

  it('fills the legend button while the legend is open, like an active toggle', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const legendButton = await screen.findByRole('button', { name: 'Map legend' })
    const wasOpen = legendButton.getAttribute('aria-expanded') === 'true'

    if (!wasOpen) await user.click(legendButton)
    expect(legendButton).toHaveAttribute('aria-expanded', 'true')
    expect(legendButton).toHaveClass('bg-primary')

    await user.click(legendButton)
    expect(legendButton).not.toHaveClass('bg-primary')
  })
})
