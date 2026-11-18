import { create } from 'zustand'

export type SheetSnap = 'collapsed' | 'half' | 'full'

/**
 * The phone sheet's geometry. SidePanel's classes (max-md:bottom-3, max-md:translate-y-[42%])
 * must match these; the map reads them to keep its first framing clear of the sheet.
 */
export const SHEET_BOTTOM_PX = 12
/** At 'half', the sheet is pushed down by this share of its own height. */
export const SHEET_HALF_SNAP_FRACTION = 0.42

const NEXT_SNAP: Record<SheetSnap, SheetSnap> = {
  collapsed: 'half',
  half: 'full',
  full: 'collapsed',
}

interface SheetState {
  snap: SheetSnap
  setSnap: (snap: SheetSnap) => void
  /** Tap/click on the handle moves through collapsed → half → full → collapsed. */
  cycleSnap: () => void
}

/**
 * Bottom-sheet snap state for the layer panel on small screens. Desktop ignores it.
 * Starts lowered: the map (and the whole study area) comes first, and the peek with the
 * Layers / Notes tabs keeps the panel discoverable.
 */
export const useSheetStore = create<SheetState>((set) => ({
  snap: 'collapsed',
  setSnap: (snap) => set({ snap }),
  cycleSnap: () => set((state) => ({ snap: NEXT_SNAP[state.snap] })),
}))
