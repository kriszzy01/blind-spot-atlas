import { create } from 'zustand'

/** The air-quality row's id, also its data-card disclosure key. */
export const AIR_QUALITY_LAYER_ID = 'openaq'

/** The wildlife-records row's id, also its data-card disclosure key. */
export const GBIF_LAYER_ID = 'gbif'

/** A request to move the map to a records square (from the panel list); a new nonce repeats it. */
interface SquareFocusRequest {
  squareIndex: number
  nonce: number
}

/** A request to scroll a station's row into view; a new nonce repeats it for the same station. */
interface StationRevealRequest {
  locationId: number
  nonce: number
}

interface LayerUiState {
  /** Layer panels whose data card is expanded, keyed by layer id. */
  openLayerDetails: Record<string, boolean>
  toggleLayerDetails: (layerId: string) => void
  /** The station marked on the map (strong ring) and in the list, like a selected note. */
  selectedStationId: number | null
  /** The station whose card is open on the map; null when closed. */
  popupStationId: number | null
  stationRevealRequest: StationRevealRequest | null
  /** A diamond was clicked: select the station and open its card. */
  openStationPopup: (locationId: number) => void
  /** Closes the card; the station stays selected, as a note does. */
  closeStationPopup: () => void
  /** "More in panel": open the air-quality data card and scroll to the station's row. */
  revealStationInPanel: (locationId: number) => void
  /** Forgets the station (the layer was switched off, or a note was opened instead). */
  clearStationSelection: () => void
  /**
   * The wildlife-records square marked on the map (strong outline) and in the busiest-squares
   * list, by its grid index (row × columns + column); and the one whose card is open.
   */
  selectedSquareIndex: number | null
  popupSquareIndex: number | null
  squareFocusRequest: SquareFocusRequest | null
  /** "More in panel" for a square: scroll the panel to it, like a note or station. */
  squareRevealRequest: SquareFocusRequest | null
  /** A square was clicked: select it and open its card. */
  openSquarePopup: (squareIndex: number) => void
  /** From the busiest-squares list: open its card and move the map to it. */
  showSquareOnMap: (squareIndex: number) => void
  closeSquarePopup: () => void
  /** "More in panel": open the wildlife data card and scroll to the square, keeping it selected. */
  revealSquareInPanel: (squareIndex: number) => void
  clearSquareSelection: () => void
}

let stationRevealNonce = 0
let squareFocusNonce = 0
let squareRevealNonce = 0

/**
 * Transient layer-panel UI state (which data cards are open, which station is selected). Not
 * in the URL: it is personal workspace state, not a view of the map.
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
  selectedStationId: null,
  popupStationId: null,
  stationRevealRequest: null,
  openStationPopup: (locationId) =>
    set({ selectedStationId: locationId, popupStationId: locationId }),
  closeStationPopup: () => set({ popupStationId: null }),
  revealStationInPanel: (locationId) =>
    set((state) => ({
      openLayerDetails: { ...state.openLayerDetails, [AIR_QUALITY_LAYER_ID]: true },
      selectedStationId: locationId,
      popupStationId: null,
      stationRevealRequest: { locationId, nonce: ++stationRevealNonce },
    })),
  clearStationSelection: () =>
    set({ selectedStationId: null, popupStationId: null, stationRevealRequest: null }),
  selectedSquareIndex: null,
  popupSquareIndex: null,
  squareFocusRequest: null,
  squareRevealRequest: null,
  openSquarePopup: (squareIndex) =>
    set({ selectedSquareIndex: squareIndex, popupSquareIndex: squareIndex }),
  showSquareOnMap: (squareIndex) =>
    set({
      selectedSquareIndex: squareIndex,
      popupSquareIndex: squareIndex,
      squareFocusRequest: { squareIndex, nonce: ++squareFocusNonce },
    }),
  closeSquarePopup: () => set({ popupSquareIndex: null }),
  revealSquareInPanel: (squareIndex) =>
    set((state) => ({
      openLayerDetails: { ...state.openLayerDetails, [GBIF_LAYER_ID]: true },
      selectedSquareIndex: squareIndex,
      popupSquareIndex: null,
      squareRevealRequest: { squareIndex, nonce: ++squareRevealNonce },
    })),
  clearSquareSelection: () =>
    set({
      selectedSquareIndex: null,
      popupSquareIndex: null,
      squareFocusRequest: null,
      squareRevealRequest: null,
    }),
}))
