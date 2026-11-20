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

/** Review states. A note's status is never stored: it comes from its review thread. */
export const annotationStatuses = ['proposed', 'under-review', 'accepted', 'contested'] as const

export type AnnotationStatus = (typeof annotationStatuses)[number]

/**
 * What someone can do to a note in review. The first three change its status; a reply adds to
 * the conversation without changing it. A withdrawal takes back an earlier step: the thread
 * still grows (the step stays, marked withdrawn), and the status comes from the steps left.
 */
export const reviewActions = ['start-review', 'accept', 'contest', 'reply', 'withdraw'] as const

export type ReviewAction = (typeof reviewActions)[number]

/** Layers an interpretation can say it reads. */
export const readableLayerIds = ['sentinel2', 'landsat', 'cloud-mask'] as const

const imagerySensors = ['sentinel2', 'landsat'] as const

const pointSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])

const referenceSchema = z.object({ label: z.string().min(1), url: z.url() })

/**
 * Speculation framings: an open question, a what-if, or a proposal of what should be
 * observed (and how) to fill a gap. A proposal stays speculation: it never reads as data.
 */
export const speculationFramings = ['question', 'what-if', 'proposal'] as const

export type SpeculationFraming = (typeof speculationFramings)[number]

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
    error: 'Choose whether this is a question, a what-if or a proposal.',
  }),
  /** A proposal's "how": the sensor, survey or other method that would observe it. */
  observationMethod: z
    .string()
    .trim()
    .min(1, 'Say how it could be observed, e.g. a sensor, a survey or another satellite.')
    .max(300, 'Keep this under 300 characters.'),
}

/**
 * One step in a note's review thread. The thread only ever grows, so the note's status (the
 * latest status-changing step) always comes with who changed it, when and why.
 */
export const reviewStepSchema = z
  .object({
    id: z.string().min(1),
    action: z.enum(reviewActions),
    /** Who did it: like a note's author, never anonymous. */
    authorName: annotationFieldSchemas.creatorName,
    createdAt: z.iso.datetime(),
    /** Why: required to contest or reply, optional to start a review or accept. */
    text: z.string().trim().max(1000, 'Keep this under 1000 characters.'),
    /** Invented to show how review works; never a real review. */
    isIllustrative: z.boolean().default(false),
    /** The step a withdrawal takes back: set on withdrawals, and only on them. */
    withdrawsStepId: z.string().min(1).optional(),
  })
  .refine(
    (step) => !(step.action === 'contest' || step.action === 'reply') || step.text.length > 0,
    {
      message: 'Say why.',
      path: ['text'],
    },
  )
  .refine((step) => (step.action === 'withdraw') === (step.withdrawsStepId !== undefined), {
    message: 'A withdrawal names the step it takes back, and only a withdrawal does.',
    path: ['withdrawsStepId'],
  })

export type ReviewStep = z.infer<typeof reviewStepSchema>

/** The status a review action leads to; a reply or a withdrawal sets none of its own. */
const statusAfter: Record<ReviewAction, AnnotationStatus | null> = {
  'start-review': 'under-review',
  accept: 'accepted',
  contest: 'contested',
  reply: null,
  withdraw: null,
}

/** Which steps in a thread have been withdrawn, each with the withdrawal that took it back. */
export function withdrawalsByStepId(
  reviewThread: readonly ReviewStep[],
): ReadonlyMap<string, ReviewStep> {
  return new Map(
    reviewThread.flatMap((step) =>
      step.action === 'withdraw' && step.withdrawsStepId ? [[step.withdrawsStepId, step]] : [],
    ),
  )
}

/**
 * Whether a step can still be withdrawn: one made on this device (never an illustrative one),
 * not a withdrawal itself, and not already withdrawn.
 */
export function isReviewStepWithdrawable(
  step: ReviewStep,
  reviewThread: readonly ReviewStep[],
): boolean {
  return (
    !step.isIllustrative &&
    step.action !== 'withdraw' &&
    !withdrawalsByStepId(reviewThread).has(step.id)
  )
}

/**
 * A note's status: the latest status-changing step in its thread that hasn't been withdrawn,
 * or proposed if none.
 */
export function annotationStatus(annotation: {
  reviewThread: readonly ReviewStep[]
}): AnnotationStatus {
  const withdrawals = withdrawalsByStepId(annotation.reviewThread)
  for (let index = annotation.reviewThread.length - 1; index >= 0; index--) {
    const step = annotation.reviewThread[index]
    const status = step && !withdrawals.has(step.id) ? statusAfter[step.action] : null
    if (status) return status
  }
  return 'proposed'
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
  createdAt: z.iso.datetime(),
  /** Its review, oldest first; it only grows. Notes saved before review existed have none. */
  reviewThread: z.array(reviewStepSchema).default([]),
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
  baseAnnotationSchema
    .extend({
      kind: z.literal('speculation'),
      framing: annotationFieldSchemas.framing,
      /** Set on proposals, and only on them. */
      observationMethod: annotationFieldSchemas.observationMethod.optional(),
    })
    .refine((note) => (note.framing === 'proposal') === (note.observationMethod !== undefined), {
      message: 'A proposal says how it could be observed; other framings leave this out.',
      path: ['observationMethod'],
    }),
])

export type Annotation = z.infer<typeof annotationSchema>
