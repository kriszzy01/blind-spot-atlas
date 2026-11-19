import { describe, expect, it } from 'vitest'
import {
  type Annotation,
  annotationKinds,
  annotationSchema,
  annotationStatus,
  type ReviewStep,
  reviewStepSchema,
} from '@/features/annotations/annotation-schema'
import {
  ANNOTATION_STORAGE_KEY,
  createLocalAnnotationStore,
  HIDDEN_SEEDS_STORAGE_KEY,
  SEED_REVIEW_STEPS_STORAGE_KEY,
  seedAnnotations,
} from '@/features/annotations/annotation-store'

/** A minimal in-memory Storage, optionally refusing writes like a full or private browser. */
function createMemoryStorage(initialEntries: Record<string, string> = {}, refusesWrites = false) {
  const entries = new Map(Object.entries(initialEntries))
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (refusesWrites) throw new Error('QuotaExceededError')
      entries.set(key, value)
    },
    removeItem: (key: string) => entries.delete(key),
    clear: () => entries.clear(),
    key: () => null,
    get length() {
      return entries.size
    },
  } satisfies Storage
}

const [firstSeed] = seedAnnotations
if (!firstSeed) throw new Error('No seed annotations')
const deviceNote: Annotation = { ...firstSeed, id: 'device-note', isIllustrative: false }

describe('seed annotations', () => {
  it('has one of each kind, all illustrative', () => {
    for (const kind of annotationKinds) {
      expect(seedAnnotations.filter((annotation) => annotation.kind === kind)).toHaveLength(1)
    }
    expect(seedAnnotations.every((annotation) => annotation.isIllustrative)).toBe(true)
  })

  it('flags at least one local-knowledge note and one speculation as blind spots', () => {
    const blindSpotKinds = seedAnnotations
      .filter((annotation) => annotation.isBlindSpot)
      .map((annotation) => annotation.kind)
    expect(blindSpotKinds).toEqual(expect.arrayContaining(['situated-knowledge', 'speculation']))
  })

  it('marks invented content as an example unless its claims cite a source', () => {
    for (const annotation of seedAnnotations) {
      if (annotation.references.length === 0) {
        expect(annotation.text).toMatch(/^Example/)
      }
    }
  })
})

describe('annotationSchema', () => {
  it("rejects a note missing its kind's required field", () => {
    const { methodOrSource: _removed, ...measurementWithoutMethod } = {
      ...firstSeed,
      kind: 'measurement' as const,
      methodOrSource: 'probe',
    }
    expect(annotationSchema.safeParse(measurementWithoutMethod).success).toBe(false)
  })
})

describe('createLocalAnnotationStore', () => {
  it('lists seeds followed by valid saved notes, skipping invalid ones', () => {
    const storage = createMemoryStorage({
      [ANNOTATION_STORAGE_KEY]: JSON.stringify([deviceNote, { id: 'broken' }]),
    })
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })

    expect(store.list().map((annotation) => annotation.id)).toEqual([
      ...seedAnnotations.map((annotation) => annotation.id),
      'device-note',
    ])
  })

  it('shows the seeds when storage is blocked or holds bad JSON', () => {
    const blockedStore = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => {
        throw new Error('SecurityError')
      },
    })
    const corruptStore = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => createMemoryStorage({ [ANNOTATION_STORAGE_KEY]: '{not json' }),
    })

    expect(blockedStore.list()).toHaveLength(seedAnnotations.length)
    expect(corruptStore.list()).toHaveLength(seedAnnotations.length)
  })

  it('saves a new note, notifies subscribers and keeps the list stable between changes', () => {
    const storage = createMemoryStorage()
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })
    const listBefore = store.list()
    expect(store.list()).toBe(listBefore)
    let changeCount = 0
    store.subscribe(() => {
      changeCount += 1
    })

    const { wasSaved } = store.create(deviceNote)

    expect(wasSaved).toBe(true)
    expect(changeCount).toBe(1)
    expect(store.list().at(-1)?.id).toBe('device-note')
    expect(JSON.parse(storage.getItem(ANNOTATION_STORAGE_KEY) ?? '[]')).toHaveLength(1)
  })

  it('keeps a new note for the session when storage refuses it', () => {
    const store = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => createMemoryStorage({}, true),
    })

    const { wasSaved } = store.create(deviceNote)

    expect(wasSaved).toBe(false)
    expect(store.list().at(-1)?.id).toBe('device-note')
  })

  it("deletes this device's own notes outright", () => {
    const storage = createMemoryStorage()
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })
    store.create(deviceNote)

    expect(store.remove(deviceNote.id)).toEqual({ wasRemoved: true, wasSaved: true })
    expect(store.remove('unknown')).toEqual({ wasRemoved: false, wasSaved: false })

    expect(store.list()).toHaveLength(seedAnnotations.length)
    expect(JSON.parse(storage.getItem(ANNOTATION_STORAGE_KEY) ?? '[]')).toEqual([])
  })

  it('deletes a seed on this device for good: it stays gone after a refresh', () => {
    const storage = createMemoryStorage()
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })

    expect(store.remove(firstSeed.id)).toEqual({ wasRemoved: true, wasSaved: true })
    expect(store.list().map((annotation) => annotation.id)).not.toContain(firstSeed.id)
    expect(JSON.parse(storage.getItem(HIDDEN_SEEDS_STORAGE_KEY) ?? '[]')).toEqual([firstSeed.id])

    // A refresh builds a new store from the same browser storage.
    const afterRefresh = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => storage,
    })
    expect(afterRefresh.list()).toHaveLength(seedAnnotations.length - 1)
    expect(afterRefresh.remove(firstSeed.id)).toEqual({ wasRemoved: false, wasSaved: false })
  })

  it('hides a seed for this session only when storage refuses the change', () => {
    const store = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => createMemoryStorage({}, true),
    })

    expect(store.remove(firstSeed.id)).toEqual({ wasRemoved: true, wasSaved: false })
    expect(store.list()).toHaveLength(seedAnnotations.length - 1)
  })
})

function makeStep(overrides: Partial<ReviewStep> = {}): ReviewStep {
  return {
    id: 'step-1',
    action: 'start-review',
    authorName: 'Ana',
    createdAt: '2026-11-19T10:00:00.000Z',
    text: '',
    isIllustrative: false,
    ...overrides,
  }
}

describe('annotationStatus', () => {
  it('is proposed with no review, then the latest status-changing step', () => {
    expect(annotationStatus({ reviewThread: [] })).toBe('proposed')
    expect(
      annotationStatus({
        reviewThread: [
          makeStep(),
          makeStep({ id: 'step-2', action: 'contest', text: 'It was mown.' }),
          // A reply keeps the status it follows.
          makeStep({ id: 'step-3', action: 'reply', text: 'Fair point.' }),
        ],
      }),
    ).toBe('contested')
  })

  it('skips withdrawn steps, so a withdrawal returns the note to where it was', () => {
    const reviewThread = [
      makeStep(),
      makeStep({ id: 'step-2', action: 'accept' }),
      makeStep({ id: 'step-3', action: 'withdraw', withdrawsStepId: 'step-2' }),
    ]
    expect(annotationStatus({ reviewThread })).toBe('under-review')
    expect(
      annotationStatus({ reviewThread: [reviewThread[1], reviewThread[2]] as ReviewStep[] }),
    ).toBe('proposed')
  })

  it('needs a withdrawal to name the step it takes back, and nothing else to name one', () => {
    expect(() => reviewStepSchema.parse(makeStep({ action: 'withdraw' }))).toThrow()
    expect(() => reviewStepSchema.parse(makeStep({ withdrawsStepId: 'step-0' }))).toThrow()
  })

  it('needs a reason to contest or reply', () => {
    expect(() =>
      annotationSchema.parse({ ...firstSeed, reviewThread: [makeStep({ action: 'contest' })] }),
    ).toThrow()
  })

  it('gives every example a status, with illustrative steps only', () => {
    const statuses = seedAnnotations.map(annotationStatus)
    expect(new Set(statuses)).toEqual(
      new Set(['proposed', 'under-review', 'accepted', 'contested']),
    )
    expect(
      seedAnnotations.every((annotation) =>
        annotation.reviewThread.every((step) => step.isIllustrative),
      ),
    ).toBe(true)
  })
})

describe('addReviewStep', () => {
  it("appends to a device note's own thread and saves it", () => {
    const storage = createMemoryStorage({ [ANNOTATION_STORAGE_KEY]: JSON.stringify([deviceNote]) })
    const store = createLocalAnnotationStore({ seeds: [], getStorage: () => storage })
    const { wasAdded, wasSaved } = store.addReviewStep(
      'device-note',
      makeStep({ action: 'accept' }),
    )
    expect([wasAdded, wasSaved]).toEqual([true, true])
    const reloaded = createLocalAnnotationStore({ seeds: [], getStorage: () => storage })
    expect(reloaded.list()[0]?.reviewThread.at(-1)?.action).toBe('accept')
  })

  it("keeps a seed's added steps on this device, after its own, across a refresh", () => {
    const storage = createMemoryStorage()
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })
    const seedThreadLength = firstSeed?.reviewThread.length ?? 0
    store.addReviewStep(
      firstSeed?.id ?? '',
      makeStep({ action: 'contest', text: 'Not repeatable.' }),
    )
    expect(storage.getItem(SEED_REVIEW_STEPS_STORAGE_KEY)).toContain('Not repeatable.')
    const reloaded = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => storage,
    })
    const reloadedSeed = reloaded.list().find((annotation) => annotation.id === firstSeed?.id)
    expect(reloadedSeed?.reviewThread).toHaveLength(seedThreadLength + 1)
    expect(reloadedSeed && annotationStatus(reloadedSeed)).toBe('contested')
  })

  it('keeps the step for the session when storage refuses it, and ignores unknown notes', () => {
    const store = createLocalAnnotationStore({
      seeds: seedAnnotations,
      getStorage: () => createMemoryStorage({}, true),
    })
    expect(store.addReviewStep(firstSeed?.id ?? '', makeStep({ action: 'accept' }))).toEqual({
      wasAdded: true,
      wasSaved: false,
    })
    expect(store.addReviewStep('no-such-note', makeStep())).toEqual({
      wasAdded: false,
      wasSaved: false,
    })
  })

  it('withdraws a step once, and never an illustrative one, a withdrawal or a missing one', () => {
    const unreviewedNote = { ...deviceNote, reviewThread: [] }
    const storage = createMemoryStorage({
      [ANNOTATION_STORAGE_KEY]: JSON.stringify([unreviewedNote]),
    })
    const store = createLocalAnnotationStore({ seeds: seedAnnotations, getStorage: () => storage })
    store.addReviewStep('device-note', makeStep({ action: 'accept' }))
    const withdraw = (id: string, withdrawsStepId: string, noteId = 'device-note') =>
      store.addReviewStep(noteId, makeStep({ id, action: 'withdraw', withdrawsStepId })).wasAdded

    expect(withdraw('step-2', 'step-1')).toBe(true)
    expect(withdraw('step-3', 'step-1')).toBe(false)
    expect(withdraw('step-4', 'step-2')).toBe(false)
    expect(withdraw('step-5', 'no-such-step')).toBe(false)
    const reviewedSeed = seedAnnotations.find((seed) => seed.reviewThread.length > 0)
    const illustrativeStep = reviewedSeed?.reviewThread[0]
    if (!reviewedSeed || !illustrativeStep) throw new Error('No illustrative step')
    expect(withdraw('step-6', illustrativeStep.id, reviewedSeed.id)).toBe(false)

    const reloaded = createLocalAnnotationStore({ seeds: [], getStorage: () => storage })
    const reloadedNote = reloaded.list()[0]
    expect(reloadedNote?.reviewThread.map((step) => step.action)).toEqual(['accept', 'withdraw'])
    expect(reloadedNote && annotationStatus(reloadedNote)).toBe('proposed')
  })
})
