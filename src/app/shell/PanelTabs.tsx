import type { ReactNode } from 'react'
import { isPanelTab, type PanelTab } from '@/app/shell/panel-tab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/design-system/components/ui/tabs'

interface PanelTabsRootProps {
  /** Shown on the Notes tab, so people can tell at a glance whether notes exist. */
  notesCount: number
  /** The open section (the route keeps it in the URL). */
  activeTab: PanelTab
  onActiveTabChange: (tab: PanelTab) => void
  /** The sections: `<PanelTabs.Layers>` and `<PanelTabs.Notes>`. */
  children: ReactNode
}

interface PanelTabsSectionProps {
  children: ReactNode
}

/**
 * The panel's two sections. Tabs keep Imagery and Notes from fighting for the same
 * height: Notes get the whole panel, and the count on the tab makes them discoverable
 * instead of buried below the scene picker. Compose it like a design-system component:
 *
 *   <PanelTabs notesCount={8}>
 *     <PanelTabs.Layers>…</PanelTabs.Layers>
 *     <PanelTabs.Notes>…</PanelTabs.Notes>
 *   </PanelTabs>
 */
function PanelTabsRoot({ notesCount, activeTab, onActiveTabChange, children }: PanelTabsRootProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        if (isPanelTab(value)) onActiveTabChange(value)
      }}
      // Grows with its content (no flex-1/min-h-0 squeeze), so the panel's own bottom padding
      // lands after the last control instead of being lost under overflowing content.
      className="flex flex-col gap-0"
    >
      {/* File dividers, not pills: the sensor switch inside Layers is a pill segmented
          control, and the two must not read as the same level of choice. Full-bleed: the
          tabs run edge to edge as the panel's header (on desktop they also rise into the
          panel's top padding; on phones the sheet's handle sits above them). The panel's
          own edges stand in for the outer borders. */}
      <TabsList
        variant="folder"
        aria-label="Panel sections"
        className="-mx-(--space-panel) w-auto shrink-0 md:-mt-(--space-panel) [&>*]:border-t-0 [&>*:first-child]:border-l-0 [&>*:last-child]:border-r-0"
      >
        <TabsTrigger value="layers">Layers</TabsTrigger>
        <TabsTrigger value="notes">
          Notes
          <span
            aria-hidden="true"
            className="rounded-full bg-muted-foreground/15 px-1.5 text-[10px] tabular-nums"
          >
            {notesCount}
          </span>
          <span className="sr-only"> ({notesCount})</span>
        </TabsTrigger>
      </TabsList>
      {children}
    </Tabs>
  )
}

/** The Layers section: shown while the Layers tab is active. */
function PanelTabsLayers({ children }: PanelTabsSectionProps) {
  return (
    <TabsContent value="layers" className="pt-4">
      {children}
    </TabsContent>
  )
}

/** The Notes section: shown while the Notes tab is active. */
function PanelTabsNotes({ children }: PanelTabsSectionProps) {
  return (
    <TabsContent value="notes" className="pt-4">
      {children}
    </TabsContent>
  )
}

export const PanelTabs = Object.assign(PanelTabsRoot, {
  Layers: PanelTabsLayers,
  Notes: PanelTabsNotes,
})
