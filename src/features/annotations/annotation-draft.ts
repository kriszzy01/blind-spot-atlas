import { z } from 'zod'
import { DEMO_BBOX } from '@/app/config'
import {
  type Annotation,
  annotationFieldSchemas,
  annotationKinds,
  annotationSchema,
  readableLayerIds,
  roughSizes,
  speculationFramings,
} from '@/features/annotations/annotation-schema'
import type { MapCamera } from '@/features/map/map-camera'

/**
 * The add-note form. Every kind's field is present (the form keeps what was typed if the
 * kind changes), but only the chosen kind's field is checked, with the same rules a stored
 * note must pass (annotationFieldSchemas).
 */
export const noteFormSchema = z
  .object({
    kind: z.enum(annotationKinds, { error: 'Choose what kind of note this is.' }),
    title: annotationFieldSchemas.title,
    text: annotationFieldSchemas.text,
    creatorName: annotationFieldSchemas.creatorName,
    roughSize: z.enum(roughSizes),
    methodOrSource: z.string(),
    layersRead: z.array(z.enum(readableLayerIds)),
    relationshipToPlace: z.string(),
    framing: z.enum(speculationFramings).optional(),
    observationMethod: z.string(),
    /** Adds the note to the Blind spots view (Step 5); the note keeps its kind's look. */
    isBlindSpot: z.boolean(),
  })
  .superRefine((values, context) => {
    const kindField = {
      measurement: ['methodOrSource', annotationFieldSchemas.methodOrSource],
      interpretation: ['layersRead', annotationFieldSchemas.layersRead],
      'situated-knowledge': ['relationshipToPlace', annotationFieldSchemas.relationshipToPlace],
      speculation: ['framing', annotationFieldSchemas.framing],
    } as const
    const [fieldName, fieldSchema] = kindField[values.kind]
    const result = fieldSchema.safeParse(values[fieldName])
    if (!result.success) {
      for (const issue of result.error.issues) {
        context.addIssue({ code: 'custom', message: issue.message, path: [fieldName] })
      }
    }
    // A proposal also says how it could be observed.
    if (values.kind === 'speculation' && values.framing === 'proposal') {
      const methodResult = annotationFieldSchemas.observationMethod.safeParse(
        values.observationMethod,
      )
      for (const issue of methodResult.error?.issues ?? []) {
        context.addIssue({ code: 'custom', message: issue.message, path: ['observationMethod'] })
      }
    }
  })

export type NoteFormValues = z.infer<typeof noteFormSchema>

/** What the map was showing when the note was made, read from the URL and manifests. */
export interface NoteContext {
  id: string
  point: readonly [longitude: number, latitude: number]
  camera: MapCamera
  /** The sensor and Sentinel-2 scene chosen in the panel (the view to reopen). */
  view: { imagery: 'sentinel2' | 'landsat'; sceneId: string }
  /** The exact image on screen, which the note refers to. */
  image: {
    sensor: 'sentinel2' | 'landsat'
    sceneId: string
    acquiredAt: string
    manifestGeneratedAt: string
  }
  createdAt: Date
}

/** Is the point inside the study area, where the masks and data apply? */
export function isInStudyArea([longitude, latitude]: readonly [number, number]): boolean {
  const [west, south, east, north] = DEMO_BBOX
  return longitude >= west && longitude <= east && latitude >= south && latitude <= north
}

/** Builds a stored note from the form and the view it was made in. Throws if invalid. */
export function buildAnnotationFromForm(values: NoteFormValues, context: NoteContext): Annotation {
  const common = {
    id: context.id,
    title: values.title,
    text: values.text,
    target: { point: [context.point[0], context.point[1]], roughSize: values.roughSize },
    view: { camera: context.camera, ...context.view },
    dataVersion: context.image,
    creator: { name: values.creatorName },
    isBlindSpot: values.isBlindSpot,
    reviewThread: [],
    createdAt: context.createdAt.toISOString(),
    isIllustrative: false,
  }
  switch (values.kind) {
    case 'measurement':
      return annotationSchema.parse({
        ...common,
        kind: 'measurement',
        methodOrSource: values.methodOrSource,
      })
    case 'interpretation':
      return annotationSchema.parse({
        ...common,
        kind: 'interpretation',
        layersRead: values.layersRead,
      })
    case 'situated-knowledge':
      return annotationSchema.parse({
        ...common,
        kind: 'situated-knowledge',
        relationshipToPlace: values.relationshipToPlace,
      })
    case 'speculation':
      return annotationSchema.parse({
        ...common,
        kind: 'speculation',
        framing: values.framing,
        ...(values.framing === 'proposal' ? { observationMethod: values.observationMethod } : {}),
      })
  }
}
