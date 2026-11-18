import { z } from 'zod'

/**
 * A note on the map. Four kinds, kept apart on purpose: mixing them is how opinion passes
 * as data, so each kind requires its own field and gets its own marker shape.
 *
 * Field names lean on the W3C Web Annotation model so notes can be exported later:
 * `text` is the body, `target` is what the note points at, `creator` is the author and
 * `createdAt` is `created`.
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

/** Speculation framings: an open question, or a what-if. */
export const speculationFramings = ['question', 'what-if'] as const

/**
 * The rules for the fields people type, with messages written for them. Shared by stored
 * notes (below) and the add-note form, so the form can never accept a note the store rejects.
 */
export const annotationFieldSchemas = {
  title: z
    .string()
    .trim()
    .min(1, 'Give the note a short title.')
    .max(80, 'Keep the title under 80 characters.'),
  text: z
    .string()
    .trim()
    .min(1, 'Write the note.')
    .max(1000, 'Keep the note under 1000 characters.'),
  creatorName: z
    .string()
    .trim()
    .min(1, 'Add your name.')
    .max(60, 'Keep the name under 60 characters.'),
  methodOrSource: z
    .string()
    .trim()
    .min(1, 'Say how it was measured, or where the figure comes from.')
    .max(300, 'Keep this under 300 characters.'),
  layersRead: z
    .array(z.enum(readableLayerIds))
    .min(1, 'Choose at least one layer this reading is based on.'),
  relationshipToPlace: z
    .string()
    .trim()
    .min(1, 'Say how you know this place, e.g. you live or work nearby.')
    .max(300, 'Keep this under 300 characters.'),
  framing: z.enum(speculationFramings, {
    error: 'Choose whether this is a question or a what-if.',
  }),
}

const baseAnnotationSchema = z.object({
  id: z.string().min(1),
  /** Short heading for lists. */
  title: annotationFieldSchemas.title,
  /** The note itself (W3C body). */
  text: annotationFieldSchemas.text,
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
  /** Who wrote it (W3C creator). Required: every note is someone's, never anonymous data. */
  creator: z.object({ name: annotationFieldSchemas.creatorName }),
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
    methodOrSource: annotationFieldSchemas.methodOrSource,
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('interpretation'),
    layersRead: annotationFieldSchemas.layersRead,
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('situated-knowledge'),
    relationshipToPlace: annotationFieldSchemas.relationshipToPlace,
  }),
  baseAnnotationSchema.extend({
    kind: z.literal('speculation'),
    framing: annotationFieldSchemas.framing,
  }),
])

export type Annotation = z.infer<typeof annotationSchema>
