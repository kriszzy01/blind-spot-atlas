import { create } from 'zustand'

const panelTabs = ['layers', 'notes'] as const

export type PanelTab = (typeof panelTabs)[number]

/** Narrows a Tabs value (typed as unknown by Base UI) to one of the panel's tabs. */
export function isPanelTab(value: unknown): value is PanelTab {
  return panelTabs.some((panelTab) => panelTab === value)
}

interface PanelTabsState {
  activeTab: PanelTab
  setActiveTab: (tab: PanelTab) => void
}

/** Which panel section is showing. Personal workspace state, not a view of the map. */
export const usePanelTabsStore = create<PanelTabsState>((set) => ({
  activeTab: 'layers',
  setActiveTab: (tab) => set({ activeTab: tab }),
}))
