import { z } from 'zod'
import {
  type AnnotationStatus,
  annotationFieldSchemas,
  type ReviewAction,
  type ReviewStep,
} from '@/features/annotations/annotation-schema'

/** The Review page's sections, in the order a note moves through them. */
export const reviewSectionOrder: readonly AnnotationStatus[] = [
  'proposed',
  'under-review',
  'contested',
  'accepted',
]

/** How a step reads in the thread: "Ana contested it". */
export const reviewActionVerbs: Record<ReviewAction, string> = {
  'start-review': 'started a review',
  accept: 'accepted it',
  contest: 'contested it',
  reply: 'replied',
  withdraw: 'withdrew a step',
}

/** The buttons that open each step's form. */
export const reviewActionButtonLabels: Record<ReviewAction, string> = {
  'start-review': 'Start review',
  accept: 'Accept',
  contest: 'Contest',
  reply: 'Reply',
  withdraw: 'Withdraw',
}

/** The form's text field: a reason is required to contest or reply, optional otherwise. */
export const reviewTextLabels: Record<ReviewAction, string> = {
  'start-review': 'What will you check? (optional)',
  accept: 'Why accept it? (optional)',
  contest: 'Why do you contest it?',
  reply: 'Your reply',
  withdraw: 'Why withdraw it? (optional)',
}

/** The questions this demo leaves open, for LAS's community to decide. */
export const openReviewQuestions = [
  'Who can review a note, and how many reviewers does it take to accept one?',
  'Should people be able to accept their own notes?',
  'Can a contested note be resolved, and by whom?',
  'Should a measurement be reviewed differently from situated knowledge or a speculation?',
  'What happens to a note made on an image that is no longer shown?',
] as const

/** The form's rules, with messages for people. The name follows a note author's rules. */
/** Whether a review step needs written text: a reason to contest, or the reply itself. */
export function isReviewTextRequired(action: ReviewAction): boolean {
  return action === 'contest' || action === 'reply'
}

export function reviewStepFormSchema(action: ReviewAction) {
  return z.object({
    authorName: annotationFieldSchemas.creatorName,
    text: isReviewTextRequired(action)
      ? z
          .string()
          .trim()
          .min(1, action === 'contest' ? 'Say why you contest it.' : 'Write your reply.')
          .max(1000, 'Keep this under 1000 characters.')
      : z.string().trim().max(1000, 'Keep this under 1000 characters.'),
  })
}

export type ReviewStepFormValues = z.infer<ReturnType<typeof reviewStepFormSchema>>

/** A review step from the form's values, made now by the person who filled it in. */
export function buildReviewStep(
  action: ReviewAction,
  values: ReviewStepFormValues,
  context: { id: string; createdAt: Date; withdrawsStepId?: string },
): ReviewStep {
  return {
    id: context.id,
    action,
    authorName: values.authorName.trim(),
    createdAt: context.createdAt.toISOString(),
    text: values.text.trim(),
    isIllustrative: false,
    ...(context.withdrawsStepId ? { withdrawsStepId: context.withdrawsStepId } : {}),
  }
}
