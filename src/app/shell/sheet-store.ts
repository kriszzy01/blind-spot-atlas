import { create } from 'zustand'

export type SheetSnap = 'collapsed' | 'half' | 'full'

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
 * Default 'half' keeps the panel discoverable without hiding the map.
 */
export const useSheetStore = create<SheetState>((set) => ({
  snap: 'half',
  setSnap: (snap) => set({ snap }),
  cycleSnap: () => set((state) => ({ snap: NEXT_SNAP[state.snap] })),
}))
