import { create } from 'zustand'
import type { MapCamera } from '@/features/map/map-camera'

/**
 * A one-shot request to fly the map to a view. It carries the camera itself, so later
 * changes to the notes (such as adding one) can never replay it; a fresh nonce re-flies
 * even to the same view.
 */
export interface LocateRequest {
  camera: MapCamera
  nonce: number
}

/** A one-shot request to show a note in the panel list ("More in panel"). */
export interface RevealRequest {
  annotationId: string
  nonce: number
}

// Monotonic, so two requests in the same millisecond still count as distinct.
let locateNonce = 0
let revealNonce = 0

interface AnnotationUiState {
  /** The note expanded in the list and highlighted on the map, if any. */
  selectedAnnotationId: string | null
  /** The note whose popup is open on the map, if any (set by marker clicks). */
  popupAnnotationId: string | null
  /** The marker under the pointer, if any (drives the hover tooltip and ring). */
  hoveredAnnotationId: string | null
  /** The latest fly-to, consumed by the map. */
  locateRequest: LocateRequest | null
  /** The latest request to bring a note into view in the list, consumed by the list. */
  revealRequest: RevealRequest | null
  /** Selecting the open note again closes it. List rows expand in place: no map movement. */
  toggleAnnotation: (annotationId: string) => void
  /** Marker click: selects the note and opens its popup on the map. */
  selectAnnotation: (annotationId: string) => void
  closePopup: () => void
  setHoveredAnnotation: (annotationId: string | null) => void
  /** Asks the map to fly to a note's stored view ("Show on map"). */
  requestLocate: (camera: MapCamera) => void
  /** Selects a note and asks the list to scroll it to the middle ("More in panel"). */
  requestReveal: (annotationId: string) => void
}

/**
 * Transient note state: what is open where. Selection (reading) and location (flying) are
 * deliberately separate gestures, so reading a note never yanks the map away.
 */
export const useAnnotationUiStore = create<AnnotationUiState>((set) => ({
  selectedAnnotationId: null,
  popupAnnotationId: null,
  hoveredAnnotationId: null,
  locateRequest: null,
  revealRequest: null,
  toggleAnnotation: (annotationId) =>
    set((state) => ({
      selectedAnnotationId: state.selectedAnnotationId === annotationId ? null : annotationId,
      // Reading another note in the panel closes any popup: two open notes is one too many.
      popupAnnotationId: null,
    })),
  selectAnnotation: (annotationId) =>
    set({ selectedAnnotationId: annotationId, popupAnnotationId: annotationId }),
  closePopup: () => set({ popupAnnotationId: null }),
  setHoveredAnnotation: (annotationId) => set({ hoveredAnnotationId: annotationId }),
  requestLocate: (camera) => set({ locateRequest: { camera, nonce: ++locateNonce } }),
  requestReveal: (annotationId) =>
    set({
      selectedAnnotationId: annotationId,
      revealRequest: { annotationId, nonce: ++revealNonce },
    }),
}))
