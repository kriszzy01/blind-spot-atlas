import { create } from 'zustand'

interface AnnotationUiState {
  /** The note open in the list and highlighted on the map, if any. */
  selectedAnnotationId: string | null
  /** Selecting the open note again closes it. */
  toggleAnnotation: (annotationId: string) => void
  /** Opens a note (from a marker click); never closes it. */
  selectAnnotation: (annotationId: string) => void
}

/** Transient note selection: personal workspace state, not a view of the map. */
export const useAnnotationUiStore = create<AnnotationUiState>((set) => ({
  selectedAnnotationId: null,
  toggleAnnotation: (annotationId) =>
    set((state) => ({
      selectedAnnotationId: state.selectedAnnotationId === annotationId ? null : annotationId,
    })),
  selectAnnotation: (annotationId) => set({ selectedAnnotationId: annotationId }),
}))
