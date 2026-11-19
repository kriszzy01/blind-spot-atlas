import { z } from 'zod'

const panelTabs = ['layers', 'notes'] as const

export type PanelTab = (typeof panelTabs)[number]

/** Narrows a Tabs value (typed as unknown by Base UI) to one of the panel's tabs. */
export function isPanelTab(value: unknown): value is PanelTab {
  return panelTabs.some((panelTab) => panelTab === value)
}

/**
 * Which panel section is open, in the URL so a shared link opens the same tab. Absent means
 * Layers; only `notes` is written (like the other view params, defaults stay out of the URL).
 */
export const panelSearchSchema = z.object({
  panel: z.enum(panelTabs).optional().catch(undefined),
})
