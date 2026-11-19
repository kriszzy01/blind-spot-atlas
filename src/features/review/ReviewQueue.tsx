import { useId } from 'react'
import {
  type Annotation,
  annotationStatus,
  type ReviewAction,
} from '@/features/annotations/annotation-schema'
import { annotationStore, useAnnotations } from '@/features/annotations/annotation-store'
import { ReviewNoteCard } from '@/features/review/ReviewNoteCard'
import { reviewStatusLabels } from '@/features/review/ReviewStatusLabel'
import {
  buildReviewStep,
  openReviewQuestions,
  type ReviewStepFormValues,
  reviewSectionOrder,
} from '@/features/review/review-format'

/**
 * The review queue: every note, grouped by where it is in review (proposed, under review,
 * contested, accepted), each with its thread and actions. It shows the process without
 * deciding the rules: anyone can act here, and the open questions are LAS's community's to
 * answer.
 */
export function ReviewQueue() {
  const annotations = useAnnotations()
  const questionsHeadingId = useId()
  const notesByStatus = new Map(
    reviewSectionOrder.map((status) => [
      status,
      annotations.filter((annotation) => annotationStatus(annotation) === status),
    ]),
  )

  const addStep = (
    annotation: Annotation,
    action: ReviewAction,
    values: ReviewStepFormValues,
    withdrawsStepId?: string,
  ) =>
    annotationStore.addReviewStep(
      annotation.id,
      buildReviewStep(action, values, {
        id: crypto.randomUUID(),
        createdAt: new Date(),
        withdrawsStepId,
      }),
    ).wasSaved

  return (
    <article className="mx-auto max-w-3xl px-[var(--space-gutter)] py-12">
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">
        Review queue
      </h1>
      <p className="mt-4 text-pretty text-muted-foreground">
        A note on the map is a claim someone made. Here notes move from proposed, to under review,
        to accepted or contested, and every step says who took it and why. A note's status is its
        latest step; nothing is changed silently.
      </p>
      <p className="mt-3 rounded-lg border border-border px-3 py-2 text-sm text-pretty">
        <span className="font-medium">In this demo, anyone can</span> start a review, accept,
        contest or reply, including on their own notes. Steps are kept on this device only. Who
        should be able to do what is not decided here: see the open questions below.
      </p>

      {reviewSectionOrder.map((status) => {
        const notes = notesByStatus.get(status) ?? []
        return (
          <section key={status} aria-labelledby={`review-${status}`} className="mt-10">
            <h2
              id={`review-${status}`}
              className="font-heading text-xl font-semibold tracking-tight text-balance"
            >
              {reviewStatusLabels[status]}{' '}
              <span className="font-normal text-muted-foreground tabular-nums">
                · {notes.length}
              </span>
            </h2>
            {notes.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No notes here.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {notes.map((annotation) => (
                  <ReviewNoteCard
                    key={annotation.id}
                    annotation={annotation}
                    onAddStep={(action, values, withdrawsStepId) =>
                      addStep(annotation, action, values, withdrawsStepId)
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )
      })}

      <section aria-labelledby={questionsHeadingId} className="mt-12">
        <h2
          id={questionsHeadingId}
          className="font-heading text-xl font-semibold tracking-tight text-balance"
        >
          Open questions for LAS&apos;s community
        </h2>
        <p className="mt-3 text-pretty text-muted-foreground">
          The rules for review are meant to be decided with the people who use the atlas, not built
          into it. This demo leaves these open:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-pretty text-muted-foreground">
          {openReviewQuestions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </section>
    </article>
  )
}
