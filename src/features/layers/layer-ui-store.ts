import { create } from 'zustand'

interface LayerUiState {
  /** Layer panels whose data card is expanded, keyed by layer id. */
  openLayerDetails: Record<string, boolean>
  toggleLayerDetails: (layerId: string) => void
}

/**
 * Transient layer-panel UI state (which data cards are open). Not in the URL: it is
 * personal workspace state, not a view of the map.
 */
export const useLayerUiStore = create<LayerUiState>((set) => ({
  openLayerDetails: {},
  toggleLayerDetails: (layerId) =>
    set((state) => ({
      openLayerDetails: {
        ...state.openLayerDetails,
        [layerId]: !state.openLayerDetails[layerId],
      },
    })),
}))
