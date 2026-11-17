import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { PanelTabs } from '@/app/shell/PanelTabs'
import { usePanelTabsStore } from '@/app/shell/panel-tabs-store'

describe('PanelTabs', () => {
  beforeEach(() => {
    usePanelTabsStore.setState({ activeTab: 'layers' })
  })

  it('shows both sections and the notes count, and switches between them', async () => {
    const user = userEvent.setup()
    render(
      <PanelTabs notesCount={8}>
        <PanelTabs.Layers>
          <p>Imagery section</p>
        </PanelTabs.Layers>
        <PanelTabs.Notes>
          <p>Notes section</p>
        </PanelTabs.Notes>
      </PanelTabs>,
    )

    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Imagery section')).toBeInTheDocument()
    expect(screen.queryByText('Notes section')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Notes/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Notes/ })).toHaveTextContent('8')

    await user.click(screen.getByRole('tab', { name: /^Notes/ }))

    expect(screen.getByText('Notes section')).toBeInTheDocument()
    expect(screen.queryByText('Imagery section')).not.toBeInTheDocument()
    expect(usePanelTabsStore.getState().activeTab).toBe('notes')
  })
})
