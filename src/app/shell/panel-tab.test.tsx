import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

describe('the open panel tab is in the URL', () => {
  it('opens the tab a shared link names, and writes only Notes (Layers is the default)', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/?panel=notes')

    expect(await screen.findByRole('tab', { name: /^Notes/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('panel'))

    await user.click(screen.getByRole('tab', { name: /^Notes/ }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ panel: 'notes' }))
  })

  it('falls back to Layers for an unknown tab', async () => {
    renderRoute('/?panel=settings')

    expect(await screen.findByRole('tab', { name: 'Layers' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})
