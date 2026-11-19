import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PanelTabs } from '@/app/shell/PanelTabs'
import type { PanelTab } from '@/app/shell/panel-tab'

/** The tabs with real state, as the route wires them (it keeps the tab in the URL). */
function PanelTabsHarness({ onActiveTabChange }: { onActiveTabChange: (tab: PanelTab) => void }) {
  const [activeTab, setActiveTab] = useState<PanelTab>('layers')
  return (
    <PanelTabs
      notesCount={8}
      activeTab={activeTab}
      onActiveTabChange={(tab) => {
        setActiveTab(tab)
        onActiveTabChange(tab)
      }}
    >
      <PanelTabs.Layers>
        <p>Imagery section</p>
      </PanelTabs.Layers>
      <PanelTabs.Notes>
        <p>Notes section</p>
      </PanelTabs.Notes>
    </PanelTabs>
  )
}

describe('PanelTabs', () => {
  it('shows both sections and the notes count, and switches between them', async () => {
    const user = userEvent.setup()
    const handleActiveTabChange = vi.fn()
    render(<PanelTabsHarness onActiveTabChange={handleActiveTabChange} />)

    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Imagery section')).toBeInTheDocument()
    expect(screen.queryByText('Notes section')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Notes/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Notes/ })).toHaveTextContent('8')

    await user.click(screen.getByRole('tab', { name: /^Notes/ }))

    expect(screen.getByText('Notes section')).toBeInTheDocument()
    expect(screen.queryByText('Imagery section')).not.toBeInTheDocument()
    expect(handleActiveTabChange).toHaveBeenCalledWith('notes')
  })
})
