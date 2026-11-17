import { z } from 'zod'

/** Where a claim comes from. Numbered in the card in the order listed. */
export const dataCardSourceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  /** Absent for sources inside this project, such as our own selection rules. */
  url: z.url().optional(),
})

/**
 * One claim on a data card. The "honest layers" rule is enforced here: every claim cites
 * at least one source, or is marked for verification (shown as "TODO: verify").
 */
export const dataCardFieldSchema = z
  .object({
    term: z.string().min(1),
    value: z.string().min(1),
    sourceIds: z.array(z.string().min(1)),
    needsVerification: z.boolean(),
  })
  .refine((field) => field.sourceIds.length > 0 || field.needsVerification, {
    message: 'Every claim needs a source or must be marked TODO: verify',
    path: ['sourceIds'],
  })

/** A layer's data card: its claims and the sources they cite. */
export const dataCardSchema = z
  .object({
    layerId: z.string().min(1),
    fields: z.array(dataCardFieldSchema).min(1),
    sources: z.array(dataCardSourceSchema),
  })
  .superRefine((dataCard, context) => {
    const knownSourceIds = new Set(dataCard.sources.map((source) => source.id))
    dataCard.fields.forEach((field, fieldIndex) => {
      for (const sourceId of field.sourceIds) {
        if (!knownSourceIds.has(sourceId)) {
          context.addIssue({
            code: 'custom',
            message: `"${field.term}" cites unknown source "${sourceId}"`,
            path: ['fields', fieldIndex, 'sourceIds'],
          })
        }
      }
    })
  })

export type DataCardSource = z.infer<typeof dataCardSourceSchema>
export type DataCardField = z.infer<typeof dataCardFieldSchema>
export type DataCardContent = z.infer<typeof dataCardSchema>
