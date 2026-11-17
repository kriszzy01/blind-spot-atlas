import { z } from 'zod'

/**
 * A note on the map. Four kinds, kept apart on purpose: mixing them is how opinion passes
 * as data, so each kind requires its own field and gets its own marker shape.
 *
 * Field names lean on the W3C Web Annotation model so notes can be exported later:
 * `text` is the body, `target` is what the note points at, `createdAt` is `created`.
 */
export const annotationKinds = [
  'measurement',
  'interpretation',
  'situated-knowledge',
  'speculation',
] as const

export type AnnotationKind = (typeof annotationKinds)[number]

/** "Roughly how big?", drawn as a soft circle of about this diameter. */
export const roughSizes = ['spot', 'about-50-m', 'about-200-m'] as const

export type RoughSize = (typeof roughSizes)[number]

/** Review states (the review queue itself is Step 8). */
export const annotationStatuses = ['proposed', 'under-review', 'accepted', 'contested'] as const

/** Layers an interpretation can say it reads. */
export const readableLayerIds = ['sentinel2', 'landsat', 'cloud-mask'] as const

const imagerySensors = ['sentinel2', 'landsat'] as const

const pointSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])

const referenceSchema = z.object({ label: z.string().min(1), url: z.url() })

const baseAnnotationSchema = z.object({
  id: z.string().min(1),
  /** Short heading for lists. */
  title: z.string().trim().min(1).max(80),
  /** The note itself (W3C body). */
  text: z.string().trim().min(1).max(1000),
  /** Where it points (W3C target): a point plus a rough extent. */
  target: z.object({
    point: pointSchema,
    roughSize: z.enum(roughSizes),
  }),
  /** The view it was made in, from the URL, so it can be reopened as seen. */
  view: z.object({
    camera: z.object({ lng: z.number(), lat: z.number(), zoom: z.number() }),
    imagery: z.enum(imagerySensors),
    sceneId: z.string().min(1),
  }),
  /**
   * The exact image on screen when it was made. Kept even after scenes are re-picked, so
   * the note can still say which image it refers to.
   */
  dataVersion: z.object({
    sensor: z.enum(imagerySensors),
    sceneId: z.string().min(1),
    acquiredAt: z.iso.datetime(),
    manifestGeneratedAt: z.iso.datetime(),
  }),
  /** Adds the note to the Blind spots view, keeping its kind's look. */
  isBlindSpot: z.boolean(),
  status: z.enum(annotationStatuses),
  createdAt: z.iso.datetime(),
  /** Invented to show how the atlas works; never a real observation. */
  isIllustrative: z.boolean(),
  /** True when the point was placed from a map source and not checked on site. */
  isLocationUnverified: z.boolean().default(false),
  /** Sources for any factual claim in the note. */
  references: z.array(referenceSchema).default([]),
})

/** Each kind requires the field that keeps it honest. */
export const annotationSchema = z.discriminatedUnion('kind', [
  baseAnnotationSchema.extend({
    kind: z.literal('measurement'),
    methodOrSource: z.string().trim().min(1).max(300),
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('interpretation'),
    layersRead: z.array(z.enum(readableLayerIds)).min(1),
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('situated-knowledge'),
    relationshipToPlace: z.string().trim().min(1).max(300),
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('speculation'),
    framing: z.enum(['question', 'what-if']),
  }),
])

export type Annotation = z.infer<typeof annotationSchema>
