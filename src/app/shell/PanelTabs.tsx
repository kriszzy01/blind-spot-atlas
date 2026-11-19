import type { ReactNode } from 'react'
import { isPanelTab, type PanelTab } from '@/app/shell/panel-tab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/design-system/components/ui/tabs'

interface PanelTabsRootProps {
  /** Shown on the Notes tab, so people can tell at a glance whether notes exist. */
  notesCount: number
  /** The open section (the route keeps it in the URL). */
  activeTab: PanelTab
  onActiveTabChange: (tab: PanelTab) => void
  /**
   * A small control shown right of the Layers tab's label (the sources-and-method link).
   * It sits beside the tabs, not inside one: a link inside a tab button is invalid HTML and
   * would break the tabs' keyboard behaviour. It takes the next tab stop after the tabs.
   */
  layersTabAction?: ReactNode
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
function PanelTabsRoot({
  notesCount,
  activeTab,
  onActiveTabChange,
  layersTabAction,
  children,
}: PanelTabsRootProps) {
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
      <div className="relative flex shrink-0 flex-col md:-mt-(--space-panel)">
        <TabsList
          variant="folder"
          aria-label="Panel sections"
          className="-mx-(--space-panel) w-auto [&>*]:border-t-0 [&>*:first-child]:border-l-0 [&>*:last-child]:border-r-0"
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
        {layersTabAction ? (
          // The Layers tab spans the left half of the full-bleed strip, so its label is centred
          // a quarter of the way across (less half the bleed); the action sits just right of it.
          <span className="absolute top-1/2 left-[calc(25%-var(--space-panel)/2+1.875rem)] -translate-y-1/2">
            {layersTabAction}
          </span>
        ) : null}
      </div>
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
