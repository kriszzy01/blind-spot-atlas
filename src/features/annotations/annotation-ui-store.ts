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

/**
 * How the add-note form starts: blank, from "Flag a blind spot here" (the flag ticked), or
 * from "Propose an observation here" (a speculation framed as a proposal).
 */
export type NoteStart = 'note' | 'blind-spot' | 'proposal'

/**
 * Adding a note: first placing (a crosshair at the map centre; pan or click to aim), then
 * editing (the form, with the chosen point).
 */
export type NoteDraft =
  /** `previousPoint` is set when moving an open form's point: the form stays, with its text. */
  | { stage: 'placing'; previousPoint?: readonly [longitude: number, latitude: number] }
  | {
      stage: 'editing'
      point: readonly [longitude: number, latitude: number]
      /** Which map-menu item opened it, if any: the form starts accordingly. */
      startsAs: NoteStart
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
  /** The note being added, if any. */
  noteDraft: NoteDraft | null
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
  /** "Add a note": show the crosshair. Closes any popup, which would cover the aim. */
  startPlacingNote: () => void
  /** The spot is chosen (crosshair, map click or the right-click menu): open the form. */
  placeNoteAt: (point: readonly [number, number], startsAs?: NoteStart) => void
  cancelNoteDraft: () => void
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
  noteDraft: null,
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
  startPlacingNote: () =>
    set((state) => ({
      noteDraft: {
        stage: 'placing',
        previousPoint: state.noteDraft?.stage === 'editing' ? state.noteDraft.point : undefined,
      },
      popupAnnotationId: null,
    })),
  placeNoteAt: (point, startsAs = 'note') =>
    set({ noteDraft: { stage: 'editing', point, startsAs }, popupAnnotationId: null }),
  cancelNoteDraft: () => set({ noteDraft: null }),
  requestReveal: (annotationId) =>
    set({
      selectedAnnotationId: annotationId,
      revealRequest: { annotationId, nonce: ++revealNonce },
    }),
}))
