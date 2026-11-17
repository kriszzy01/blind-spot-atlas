import { beforeEach, describe, expect, it } from 'vitest'
import { useAnnotationUiStore } from '@/features/annotations/annotation-ui-store'

const noteA = 'note-a'
const noteB = 'note-b'

describe('annotation UI store', () => {
  beforeEach(() => {
    useAnnotationUiStore.setState({
      selectedAnnotationId: null,
      popupAnnotationId: null,
      locateRequest: null,
      revealRequest: null,
    })
  })

  it('toggling a note expands it in place and closes any popup', () => {
    useAnnotationUiStore.getState().selectAnnotation(noteA)

    useAnnotationUiStore.getState().toggleAnnotation(noteB)

    expect(useAnnotationUiStore.getState().selectedAnnotationId).toBe(noteB)
    expect(useAnnotationUiStore.getState().popupAnnotationId).toBeNull()
  })

  it('toggling the open note closes it', () => {
    useAnnotationUiStore.getState().toggleAnnotation(noteA)
    useAnnotationUiStore.getState().toggleAnnotation(noteA)

    expect(useAnnotationUiStore.getState().selectedAnnotationId).toBeNull()
  })

  it('a marker click selects the note and opens its popup', () => {
    useAnnotationUiStore.getState().selectAnnotation(noteA)

    expect(useAnnotationUiStore.getState().selectedAnnotationId).toBe(noteA)
    expect(useAnnotationUiStore.getState().popupAnnotationId).toBe(noteA)
  })

  it('locating carries the camera and a fresh nonce, without selecting', () => {
    const noteView = { lng: 13.4, lat: 52.47, zoom: 15 }
    useAnnotationUiStore.getState().requestLocate(noteView)
    const firstRequest = useAnnotationUiStore.getState().locateRequest

    expect(firstRequest?.camera).toEqual(noteView)
    expect(useAnnotationUiStore.getState().selectedAnnotationId).toBeNull()
    useAnnotationUiStore.getState().requestLocate(noteView)
    expect(useAnnotationUiStore.getState().locateRequest?.nonce).not.toBe(firstRequest?.nonce)
  })

  it('revealing a note selects it and asks the list to scroll, with a fresh nonce', () => {
    useAnnotationUiStore.getState().requestReveal(noteA)
    const firstRequest = useAnnotationUiStore.getState().revealRequest

    expect(useAnnotationUiStore.getState().selectedAnnotationId).toBe(noteA)
    expect(firstRequest?.annotationId).toBe(noteA)
    useAnnotationUiStore.getState().requestReveal(noteA)
    expect(useAnnotationUiStore.getState().revealRequest?.nonce).not.toBe(firstRequest?.nonce)
  })
})
