import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import {
  type Annotation,
  annotationSchema,
  isReviewStepWithdrawable,
  type ReviewStep,
  reviewStepSchema,
} from '@/features/annotations/annotation-schema'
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
 * Review steps added on this device to seeds, keyed by seed id: the bundled file can't
 * change, so they are kept here and appended to the seed's own (illustrative) thread.
 */
export const SEED_REVIEW_STEPS_STORAGE_KEY = 'blind-spot-atlas:seed-review-steps:v1'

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
  /**
   * Appends a step to a note's review thread (it never rewrites one). `wasAdded` is false for
   * unknown ids; `wasSaved` is false when the browser refused storage (this session only).
   */
  addReviewStep(annotationId: string, step: ReviewStep): { wasAdded: boolean; wasSaved: boolean }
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

/** Reads the review steps added to seeds on this device. Invalid entries are skipped. */
function readSeedReviewSteps(getStorage: () => Storage | null): Map<string, ReviewStep[]> {
  try {
    const savedJson = getStorage()?.getItem(SEED_REVIEW_STEPS_STORAGE_KEY)
    const savedEntries = z
      .record(z.string(), z.array(z.unknown()))
      .safeParse(savedJson ? JSON.parse(savedJson) : {})
    if (!savedEntries.success) return new Map()
    return new Map(
      Object.entries(savedEntries.data).map(([annotationId, steps]) => [
        annotationId,
        steps.flatMap((step) => {
          const parsedStep = reviewStepSchema.safeParse(step)
          return parsedStep.success ? [parsedStep.data] : []
        }),
      ]),
    )
  } catch {
    return new Map()
  }
}

function writeSeedReviewSteps(
  getStorage: () => Storage | null,
  seedReviewSteps: Map<string, ReviewStep[]>,
): boolean {
  try {
    const storage = getStorage()
    if (!storage) {
      return false
    }
    storage.setItem(
      SEED_REVIEW_STEPS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(seedReviewSteps)),
    )
    return true
  } catch {
    return false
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
  const seedReviewSteps = readSeedReviewSteps(getStorage)
  const listAll = () => [
    ...seeds
      .filter((seed) => !hiddenSeedIds.has(seed.id))
      .map((seed) => {
        const addedSteps = seedReviewSteps.get(seed.id)
        return addedSteps ? { ...seed, reviewThread: [...seed.reviewThread, ...addedSteps] } : seed
      }),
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
    addReviewStep: (annotationId, step) => {
      const validStep = reviewStepSchema.parse(step)
      // A withdrawal must take back a step still standing in this note's own thread.
      if (validStep.withdrawsStepId !== undefined) {
        const thread = allAnnotations.find(
          (annotation) => annotation.id === annotationId,
        )?.reviewThread
        const withdrawnStep = thread?.find(
          (threadStep) => threadStep.id === validStep.withdrawsStepId,
        )
        if (!thread || !withdrawnStep || !isReviewStepWithdrawable(withdrawnStep, thread)) {
          return { wasAdded: false, wasSaved: false }
        }
      }
      let wasSaved: boolean
      if (savedAnnotations.some((annotation) => annotation.id === annotationId)) {
        savedAnnotations = savedAnnotations.map((annotation) =>
          annotation.id === annotationId
            ? { ...annotation, reviewThread: [...annotation.reviewThread, validStep] }
            : annotation,
        )
        wasSaved = writeSavedAnnotations(getStorage, savedAnnotations)
      } else if (
        seeds.some((seed) => seed.id === annotationId) &&
        !hiddenSeedIds.has(annotationId)
      ) {
        seedReviewSteps.set(annotationId, [...(seedReviewSteps.get(annotationId) ?? []), validStep])
        wasSaved = writeSeedReviewSteps(getStorage, seedReviewSteps)
      } else {
        return { wasAdded: false, wasSaved: false }
      }
      // Kept in memory even when storage fails, so the step isn't lost this session.
      allAnnotations = listAll()
      notifyListeners()
      return { wasAdded: true, wasSaved }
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
