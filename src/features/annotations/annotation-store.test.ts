import { describe, expect, it } from 'vitest'
import {
  type Annotation,
  annotationKinds,
  annotationSchema,
} from '@/features/annotations/annotation-schema'
import {
  ANNOTATION_STORAGE_KEY,
  createLocalAnnotationStore,
  HIDDEN_SEEDS_STORAGE_KEY,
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
