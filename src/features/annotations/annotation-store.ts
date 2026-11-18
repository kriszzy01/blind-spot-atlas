import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { type Annotation, annotationSchema } from '@/features/annotations/annotation-schema'
import seedAnnotationsJson from './seed-annotations.json'

/**
 * Versioned, so a schema change can ignore old notes instead of crashing. v2 added the
 * required author (creator.name); notes saved under v1 are not read.
 */
export const ANNOTATION_STORAGE_KEY = 'blind-spot-atlas:annotations:v2'

/**
 * Where notes live. The demo keeps them on this device (seeds + localStorage); a real
 * backend replaces this by implementing the same interface, with no UI changes.
 */
export interface AnnotationStore {
  /** Seeds first, then this device's notes. Stable between changes (safe for React). */
  list(): readonly Annotation[]
  /** Validates and adds a note. `wasSaved` is false when the browser refused storage. */
  create(annotation: Annotation): { annotation: Annotation; wasSaved: boolean }
  /** Whether the note was made on this device (seeds are not, and can't be deleted). */
  isDeviceNote(annotationId: string): boolean
  /**
   * Deletes one of this device's notes. `wasRemoved` is false for seeds and unknown ids;
   * `wasSaved` is false when the browser refused storage (it is gone for this session).
   */
  remove(annotationId: string): { wasRemoved: boolean; wasSaved: boolean }
  subscribe(onChange: () => void): () => void
}

/** The illustrative seed notes, validated once when the app loads. */
export const seedAnnotations: readonly Annotation[] = z
  .array(annotationSchema)
  .parse(seedAnnotationsJson)

/** Reads this device's notes. Blocked storage or bad JSON gives none; invalid notes are skipped. */
function readSavedAnnotations(getStorage: () => Storage | null): Annotation[] {
  try {
    const savedJson = getStorage()?.getItem(ANNOTATION_STORAGE_KEY)
    if (!savedJson) {
      return []
    }
    const savedEntries = z.array(z.unknown()).safeParse(JSON.parse(savedJson))
    if (!savedEntries.success) {
      return []
    }
    return savedEntries.data.flatMap((entry) => {
      const parsedAnnotation = annotationSchema.safeParse(entry)
      return parsedAnnotation.success ? [parsedAnnotation.data] : []
    })
  } catch {
    return []
  }
}

function writeSavedAnnotations(
  getStorage: () => Storage | null,
  savedAnnotations: readonly Annotation[],
): boolean {
  try {
    const storage = getStorage()
    if (!storage) {
      return false
    }
    storage.setItem(ANNOTATION_STORAGE_KEY, JSON.stringify(savedAnnotations))
    return true
  } catch {
    return false
  }
}

/** An AnnotationStore over seed notes plus browser storage. */
export function createLocalAnnotationStore({
  seeds,
  getStorage,
}: {
  seeds: readonly Annotation[]
  getStorage: () => Storage | null
}): AnnotationStore {
  let savedAnnotations = readSavedAnnotations(getStorage)
  let allAnnotations: readonly Annotation[] = [...seeds, ...savedAnnotations]
  const listeners = new Set<() => void>()
  const notifyListeners = () => {
    for (const listener of listeners) {
      listener()
    }
  }

  return {
    list: () => allAnnotations,
    create: (annotation) => {
      const validAnnotation = annotationSchema.parse(annotation)
      savedAnnotations = [...savedAnnotations, validAnnotation]
      // Kept in memory even when storage fails, so the note isn't lost this session.
      allAnnotations = [...seeds, ...savedAnnotations]
      const wasSaved = writeSavedAnnotations(getStorage, savedAnnotations)
      notifyListeners()
      return { annotation: validAnnotation, wasSaved }
    },
    isDeviceNote: (annotationId) =>
      savedAnnotations.some((annotation) => annotation.id === annotationId),
    remove: (annotationId) => {
      if (!savedAnnotations.some((annotation) => annotation.id === annotationId)) {
        return { wasRemoved: false, wasSaved: false }
      }
      savedAnnotations = savedAnnotations.filter((annotation) => annotation.id !== annotationId)
      allAnnotations = [...seeds, ...savedAnnotations]
      const wasSaved = writeSavedAnnotations(getStorage, savedAnnotations)
      notifyListeners()
      return { wasRemoved: true, wasSaved }
    },
    subscribe: (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
}

function getBrowserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** The app's one store. */
export const annotationStore = createLocalAnnotationStore({
  seeds: seedAnnotations,
  getStorage: getBrowserStorage,
})

/** All notes, re-rendering when one is added. */
export function useAnnotations(): readonly Annotation[] {
  return useSyncExternalStore(annotationStore.subscribe, annotationStore.list, annotationStore.list)
}
