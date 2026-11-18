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
 * Seeds ship with the app, so deleting one can't touch the bundled file: its id is kept
 * here instead, and the seed stays hidden on this device (across refreshes) for good.
 */
export const HIDDEN_SEEDS_STORAGE_KEY = 'blind-spot-atlas:hidden-seed-ids:v1'

/**
 * Where notes live. The demo keeps them on this device (seeds + localStorage); a real
 * backend replaces this by implementing the same interface, with no UI changes.
 */
export interface AnnotationStore {
  /** Seeds not deleted here, then this device's notes. Stable between changes (safe for React). */
  list(): readonly Annotation[]
  /** Validates and adds a note. `wasSaved` is false when the browser refused storage. */
  create(annotation: Annotation): { annotation: Annotation; wasSaved: boolean }
  /**
   * Deletes a note on this device: one of its own notes, or a seed (hidden from then on).
   * `wasRemoved` is false for unknown ids; `wasSaved` is false when the browser refused
   * storage (it is gone for this session only).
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

/** Reads the ids of seeds deleted on this device. Blocked storage or bad JSON gives none. */
function readHiddenSeedIds(getStorage: () => Storage | null): Set<string> {
  try {
    const savedJson = getStorage()?.getItem(HIDDEN_SEEDS_STORAGE_KEY)
    const savedIds = z.array(z.string()).safeParse(savedJson ? JSON.parse(savedJson) : [])
    return new Set(savedIds.success ? savedIds.data : [])
  } catch {
    return new Set()
  }
}

function writeHiddenSeedIds(getStorage: () => Storage | null, hiddenSeedIds: Set<string>): boolean {
  try {
    const storage = getStorage()
    if (!storage) {
      return false
    }
    storage.setItem(HIDDEN_SEEDS_STORAGE_KEY, JSON.stringify([...hiddenSeedIds]))
    return true
  } catch {
    return false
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
  const hiddenSeedIds = readHiddenSeedIds(getStorage)
  const listAll = () => [
    ...seeds.filter((seed) => !hiddenSeedIds.has(seed.id)),
    ...savedAnnotations,
  ]
  let allAnnotations: readonly Annotation[] = listAll()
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
      allAnnotations = listAll()
      const wasSaved = writeSavedAnnotations(getStorage, savedAnnotations)
      notifyListeners()
      return { annotation: validAnnotation, wasSaved }
    },
    remove: (annotationId) => {
      let wasSaved: boolean
      if (savedAnnotations.some((annotation) => annotation.id === annotationId)) {
        savedAnnotations = savedAnnotations.filter((annotation) => annotation.id !== annotationId)
        wasSaved = writeSavedAnnotations(getStorage, savedAnnotations)
      } else if (
        seeds.some((seed) => seed.id === annotationId) &&
        !hiddenSeedIds.has(annotationId)
      ) {
        hiddenSeedIds.add(annotationId)
        wasSaved = writeHiddenSeedIds(getStorage, hiddenSeedIds)
      } else {
        return { wasRemoved: false, wasSaved: false }
      }
      allAnnotations = listAll()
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
