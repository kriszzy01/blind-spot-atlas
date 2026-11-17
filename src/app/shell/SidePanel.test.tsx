import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SidePanel } from '@/app/shell/SidePanel'
import { useSheetStore } from '@/app/shell/sheet-store'

/** Makes the `(width < 48rem)` query match, as on a phone. */
function emulateSmallScreen() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

describe('SidePanel bottom sheet', () => {
  beforeEach(() => {
    useSheetStore.setState({ snap: 'half' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('cycles the snap from the keyboard (Enter and Space)', async () => {
    const user = userEvent.setup()
    render(<SidePanel>panel body</SidePanel>)
    const handle = screen.getByRole('button', { name: 'Layers panel' })

    handle.focus()
    await user.keyboard('{Enter}')
    expect(useSheetStore.getState().snap).toBe('full')
    await user.keyboard(' ')
    expect(useSheetStore.getState().snap).toBe('collapsed')
    expect(handle).toHaveAttribute('aria-expanded', 'false')
  })

  it('makes the hidden body inert while collapsed on a small screen', () => {
    emulateSmallScreen()
    useSheetStore.setState({ snap: 'collapsed' })
    render(
      <SidePanel>
        <button type="button">inside the sheet</button>
      </SidePanel>,
    )

    expect(screen.getByText('inside the sheet').closest('[inert]')).not.toBeNull()
  })

  it('never makes the body inert on larger screens, whatever the stored snap', () => {
    useSheetStore.setState({ snap: 'collapsed' })
    render(
      <SidePanel>
        <button type="button">inside the panel</button>
      </SidePanel>,
    )

    expect(screen.getByText('inside the panel').closest('[inert]')).toBeNull()
  })
})
