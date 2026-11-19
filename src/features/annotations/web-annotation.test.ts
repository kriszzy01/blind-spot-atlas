import { describe, expect, it } from 'vitest'
import type { Annotation } from '@/features/annotations/annotation-schema'
import { seedAnnotations } from '@/features/annotations/annotation-store'
import {
  imageItemUrl,
  placeGeoUri,
  toWebAnnotation,
  toWebAnnotationCollection,
  toWebReviewAnnotation,
  webAnnotationCollectionSchema,
  webAnnotationSchema,
} from '@/features/annotations/web-annotation'

type SituatedNote = Extract<Annotation, { kind: 'situated-knowledge' }>

function findFloodingCorner(): SituatedNote {
  const seed = seedAnnotations.find(
    (annotation) => annotation.id === 'seed-situated-flooding-corner',
  )
  if (seed?.kind !== 'situated-knowledge') throw new Error('No flooding-corner seed')
  return seed
}
const floodingCorner = findFloodingCorner()

describe('toWebAnnotation', () => {
  it('maps every kind onto a W3C motivation and a valid annotation', () => {
    const motivations = Object.fromEntries(
      seedAnnotations.map((annotation) => [
        annotation.kind,
        toWebAnnotation(annotation).motivation,
      ]),
    )
    expect(motivations).toEqual({
      measurement: 'describing',
      interpretation: 'assessing',
      'situated-knowledge': 'commenting',
      speculation: 'questioning',
    })
    for (const annotation of seedAnnotations) {
      expect(webAnnotationSchema.safeParse(toWebAnnotation(annotation)).success).toBe(true)
    }
  })

  it('keeps the text, the kind field, the author, the date and the tags', () => {
    const exported = toWebAnnotation(floodingCorner)

    expect(exported['schema:name']).toBe(floodingCorner.title)
    expect(exported.creator).toEqual({ type: 'Person', name: floodingCorner.creator.name })
    expect(exported.created).toBe(floodingCorner.createdAt)
    expect(exported.body.map((body) => body.value)).toEqual([
      floodingCorner.text,
      `Relationship to the place: ${floodingCorner.relationshipToPlace}`,
      'Situated knowledge',
      'Blind spot',
      'Illustrative example',
    ])
  })

  it('targets the exact image and the place, with the rough size as uncertainty', () => {
    const [image, place] = toWebAnnotation(floodingCorner).target

    expect(image.source).toBe(
      'https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/S2A_T33UUU_20261115T101213_L2A',
    )
    // The flooding corner is about 50 m across: a 25 m radius.
    expect(place).toBe('geo:52.472200,13.393500;u=25')
  })
})

describe('imageItemUrl and placeGeoUri', () => {
  it('builds Landsat item links from the Landsat catalogue', () => {
    expect(
      imageItemUrl({ ...floodingCorner.dataVersion, sensor: 'landsat', sceneId: 'LC08_X' }),
    ).toBe(
      'https://planetarycomputer.microsoft.com/api/stac/v1/collections/landsat-c2-l2/items/LC08_X',
    )
  })

  it('leaves out the uncertainty for a spot', () => {
    expect(placeGeoUri({ point: [13.4, 52.475], roughSize: 'spot' })).toBe(
      'geo:52.475000,13.400000',
    )
  })
})

describe('toWebAnnotationCollection', () => {
  it('wraps every note, then every review step, in one valid collection', () => {
    const collection = toWebAnnotationCollection(seedAnnotations)
    const stepCount = seedAnnotations.reduce(
      (total, annotation) => total + annotation.reviewThread.length,
      0,
    )

    expect(webAnnotationCollectionSchema.safeParse(collection).success).toBe(true)
    expect(collection.total).toBe(seedAnnotations.length + stepCount)
    expect(collection['@context'][0]).toBe('http://www.w3.org/ns/anno.jsonld')
  })

  it('exports a review step as an annotation on the note it reviews', () => {
    const contested = seedAnnotations.find(
      (annotation) => annotation.id === 'seed-interpretation-summer-grass',
    )
    const contest = contested?.reviewThread.find((step) => step.action === 'contest')
    if (!contested || !contest) throw new Error('No contested example')
    const review = toWebReviewAnnotation(contested.id, contest)
    expect(review.target).toBe('urn:blind-spot-atlas:note:seed-interpretation-summer-grass')
    expect(review.motivation).toBe('assessing')
    expect(review.body.map((body) => body.value)).toContain('Contested')
    expect(review.body.map((body) => body.value)).toContain('Illustrative example')
  })

  it('exports a withdrawal as an annotation on the step it takes back', () => {
    const withdrawal = toWebReviewAnnotation('device-note', {
      id: 'step-2',
      action: 'withdraw',
      authorName: 'Ana',
      createdAt: '2026-11-19T10:00:00.000Z',
      text: '',
      isIllustrative: false,
      withdrawsStepId: 'step-1',
    })
    expect(withdrawal.target).toBe('urn:blind-spot-atlas:review:step-1')
    expect(withdrawal.body.map((body) => body.value)).toEqual(['Withdrawn'])
  })
})
