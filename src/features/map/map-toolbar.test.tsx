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

  it('switches the Blind spots view from the map button, kept in the URL', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    const map = await screen.findByRole('region', { name: 'Map' })
    const mapButton = within(map).getByRole('button', { name: /Blind spots/ })

    await user.click(mapButton)
    await waitFor(() => expect(router.state.location.search).toMatchObject({ blindSpots: true }))
    expect(mapButton).toHaveAttribute('aria-pressed', 'true')

    await user.click(mapButton)
    await waitFor(() => expect(mapButton).toHaveAttribute('aria-pressed', 'false'))
    expect(router.state.location.search).not.toHaveProperty('blindSpots')
  })

  it('keeps the wildlife-records switch in the URL', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    await user.click(await screen.findByRole('switch', { name: 'Wildlife records' }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ gbif: true }))
  })

  it('keeps the air-quality switch in the URL', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    await user.click(await screen.findByRole('switch', { name: 'Air-quality stations' }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ airQuality: true }))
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
