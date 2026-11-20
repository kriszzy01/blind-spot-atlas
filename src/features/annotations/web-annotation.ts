import { z } from 'zod'
import {
  annotationKindLabels,
  readableLayerLabels,
  roughSizeDiameterMeters,
  speculationFramingLabels,
} from '@/features/annotations/annotation-format'
import type {
  Annotation,
  AnnotationKind,
  ReviewAction,
  ReviewStep,
} from '@/features/annotations/annotation-schema'
import { landsatManifest } from '@/features/layers/landsat-manifest'
import { sceneManifest } from '@/features/layers/scene-manifest'

/**
 * Notes as W3C Web Annotations (https://www.w3.org/TR/annotation-model/), so they can be
 * taken to Recogito and other tools that speak the standard.
 *
 * - motivation: from the kind (measurement → describing, interpretation → assessing,
 *   situated knowledge → commenting, speculation → questioning).
 * - body: the note's text, the kind's own field, and tags for the kind, a blind spot and
 *   an illustrative example, so nothing that shapes how to read the note is lost.
 * - target: the exact image (its STAC item) and the place, as a geo URI (RFC 5870) with the
 *   rough size as its uncertainty radius. The standard has no map selector of its own;
 *   a geo URI is a plain, standard IRI, though tools may not draw it on a map.
 * - The title has no W3C property, so it travels as schema.org's `name`.
 * - Each review step is its own annotation whose target is the note: "replying" for a reply,
 *   "assessing" for starting a review, accepting or contesting, tagged with which it was.
 *   A withdrawal is "assessing", tagged "Withdrawn", and targets the step it takes back.
 */

const ANNOTATION_CONTEXT = 'http://www.w3.org/ns/anno.jsonld'
const SCHEMA_ORG_CONTEXT = { schema: 'https://schema.org/' }

/** The W3C motivations our four kinds map onto. */
const motivations = ['describing', 'assessing', 'commenting', 'questioning'] as const

const motivationByKind: Record<AnnotationKind, (typeof motivations)[number]> = {
  measurement: 'describing',
  interpretation: 'assessing',
  'situated-knowledge': 'commenting',
  speculation: 'questioning',
}

const textualBodySchema = z.object({
  type: z.literal('TextualBody'),
  value: z.string().min(1),
  format: z.literal('text/plain'),
  purpose: z.enum(['describing', 'tagging']),
})

/** One note in the export. */
export const webAnnotationSchema = z.object({
  id: z.string().startsWith('urn:'),
  type: z.literal('Annotation'),
  'schema:name': z.string().min(1),
  motivation: z.enum(motivations),
  created: z.iso.datetime(),
  creator: z.object({ type: z.literal('Person'), name: z.string().min(1) }),
  body: z.array(textualBodySchema).min(2),
  target: z.tuple([
    z.object({ source: z.url(), type: z.literal('Image') }),
    z.string().startsWith('geo:'),
  ]),
})

/** One review step in the export: an annotation on the note itself. */
export const webReviewAnnotationSchema = z.object({
  id: z.string().startsWith('urn:'),
  type: z.literal('Annotation'),
  motivation: z.enum(['assessing', 'replying']),
  created: z.iso.datetime(),
  creator: z.object({ type: z.literal('Person'), name: z.string().min(1) }),
  body: z.array(textualBodySchema).min(1),
  target: z.union([
    z.string().startsWith('urn:blind-spot-atlas:note:'),
    z.string().startsWith('urn:blind-spot-atlas:review:'),
  ]),
})

/** The download: every note, then every review step, as one W3C annotation collection. */
export const webAnnotationCollectionSchema = z.object({
  '@context': z.tuple([z.literal(ANNOTATION_CONTEXT), z.object({ schema: z.url() })]),
  type: z.literal('AnnotationCollection'),
  label: z.string(),
  total: z.number().int().nonnegative(),
  first: z.object({
    type: z.literal('AnnotationPage'),
    items: z.array(z.union([webAnnotationSchema, webReviewAnnotationSchema])),
  }),
})

export type WebAnnotation = z.infer<typeof webAnnotationSchema>
export type WebReviewAnnotation = z.infer<typeof webReviewAnnotationSchema>
export type WebAnnotationCollection = z.infer<typeof webAnnotationCollectionSchema>

/** The STAC item of the image a note was made on (built from the id, so it outlives re-picks). */
export function imageItemUrl(dataVersion: Annotation['dataVersion']): string {
  const { stacApiUrl, collection } =
    dataVersion.sensor === 'landsat' ? landsatManifest : sceneManifest
  return `${stacApiUrl}/collections/${collection}/items/${dataVersion.sceneId}`
}

/** "geo:52.4722,13.3935;u=25": the place, with the rough size's radius as its uncertainty. */
export function placeGeoUri(target: Annotation['target']): string {
  const [longitude, latitude] = target.point
  const radiusMeters = roughSizeDiameterMeters[target.roughSize] / 2
  const uncertainty = radiusMeters > 0 ? `;u=${radiusMeters}` : ''
  return `geo:${latitude.toFixed(6)},${longitude.toFixed(6)}${uncertainty}`
}

/** The kind's own field, as one line ("Method or source: hand probe"). */
function kindDetailLine(annotation: Annotation): string {
  switch (annotation.kind) {
    case 'measurement':
      return `Method or source: ${annotation.methodOrSource}`
    case 'interpretation':
      return `Layers read: ${annotation.layersRead.map((layerId) => readableLayerLabels[layerId]).join(', ')}`
    case 'situated-knowledge':
      return `Relationship to the place: ${annotation.relationshipToPlace}`
    case 'speculation':
      return annotation.observationMethod
        ? `Framing: ${speculationFramingLabels[annotation.framing].toLowerCase()}. How: ${annotation.observationMethod}`
        : `Framing: ${speculationFramingLabels[annotation.framing].toLowerCase()}`
  }
}

const textBody = (value: string, purpose: 'describing' | 'tagging') =>
  ({ type: 'TextualBody', value, format: 'text/plain', purpose }) as const

const noteUrn = (annotationId: string) => `urn:blind-spot-atlas:note:${annotationId}`
const reviewUrn = (stepId: string) => `urn:blind-spot-atlas:review:${stepId}`

/** The tag that says which review step it was. */
const reviewActionTags: Record<ReviewAction, string> = {
  'start-review': 'Review started',
  accept: 'Accepted',
  contest: 'Contested',
  reply: 'Reply',
  withdraw: 'Withdrawn',
}

/**
 * One review step as a W3C Web Annotation on the note it reviews; a withdrawal targets the
 * step it takes back instead.
 */
export function toWebReviewAnnotation(annotationId: string, step: ReviewStep): WebReviewAnnotation {
  return {
    id: reviewUrn(step.id),
    type: 'Annotation',
    motivation: step.action === 'reply' ? 'replying' : 'assessing',
    created: step.createdAt,
    creator: { type: 'Person', name: step.authorName },
    body: [
      ...(step.text ? [textBody(step.text, 'describing')] : []),
      textBody(reviewActionTags[step.action], 'tagging'),
      ...(step.isIllustrative ? [textBody('Illustrative example', 'tagging')] : []),
    ],
    target: step.withdrawsStepId ? reviewUrn(step.withdrawsStepId) : noteUrn(annotationId),
  }
}

/** One note as a W3C Web Annotation. */
export function toWebAnnotation(annotation: Annotation): WebAnnotation {
  return {
    id: noteUrn(annotation.id),
    type: 'Annotation',
    'schema:name': annotation.title,
    motivation: motivationByKind[annotation.kind],
    created: annotation.createdAt,
    creator: { type: 'Person', name: annotation.creator.name },
    body: [
      textBody(annotation.text, 'describing'),
      textBody(kindDetailLine(annotation), 'describing'),
      textBody(annotationKindLabels[annotation.kind], 'tagging'),
      ...(annotation.isBlindSpot ? [textBody('Blind spot', 'tagging')] : []),
      ...(annotation.isIllustrative ? [textBody('Illustrative example', 'tagging')] : []),
    ],
    target: [
      { source: imageItemUrl(annotation.dataVersion), type: 'Image' },
      placeGeoUri(annotation.target),
    ],
  }
}

/** Every note as one W3C annotation collection, ready to save as JSON-LD. */
export function toWebAnnotationCollection(
  annotations: readonly Annotation[],
): WebAnnotationCollection {
  const items = [
    ...annotations.map(toWebAnnotation),
    ...annotations.flatMap((annotation) =>
      annotation.reviewThread.map((step) => toWebReviewAnnotation(annotation.id, step)),
    ),
  ]
  return {
    '@context': [ANNOTATION_CONTEXT, SCHEMA_ORG_CONTEXT],
    type: 'AnnotationCollection',
    label: 'Blind Spot Atlas notes',
    total: items.length,
    first: { type: 'AnnotationPage', items },
  }
}
