import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BlindSpotsPanel } from '@/features/uncertainty/BlindSpotsPanel'

describe('BlindSpotsPanel', () => {
  it('turns the view on from its labelled switch', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()
    render(<BlindSpotsPanel isOn={false} onChange={handleChange} />)

    await user.click(screen.getByRole('switch', { name: 'Blind spots view' }))
    // Base UI also passes the event details; only the new state matters.
    expect(handleChange.mock.calls[0]?.[0]).toBe(true)
  })
})
