import { Link } from '@tanstack/react-router'
import { MapPinIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import { annotationExcerpt, annotationKindLabels } from '@/features/annotations/annotation-format'
import {
  type Annotation,
  annotationStatus,
  isReviewStepWithdrawable,
  type ReviewAction,
  reviewActions,
  withdrawalsByStepId,
} from '@/features/annotations/annotation-schema'
import { useAnnotationUiStore } from '@/features/annotations/annotation-ui-store'
import { formatSceneDate } from '@/features/layers/scene-format'
import { ReviewStatusLabel } from '@/features/review/ReviewStatusLabel'
import { ReviewStepForm } from '@/features/review/ReviewStepForm'
import {
  type ReviewStepFormValues,
  reviewActionButtonLabels,
  reviewActionVerbs,
} from '@/features/review/review-format'

interface ReviewNoteCardProps {
  annotation: Annotation
  /**
   * Adds the step (a withdrawal names the step it takes back); returns whether it was saved
   * on this device (false: this session only).
   */
  onAddStep: (
    action: ReviewAction,
    values: ReviewStepFormValues,
    withdrawsStepId?: string,
  ) => boolean
}

/**
 * One note in the review queue: what it says, its review thread (who did what, when and why,
 * oldest first), and the four actions. A review can only be started on a proposed note; accept,
 * contest and reply are always open. A step made on this device can be withdrawn: it stays in
 * the thread, marked withdrawn, and no longer counts. In this demo anyone can do any of them.
 */
export function ReviewNoteCard({ annotation, onAddStep }: ReviewNoteCardProps) {
  const titleId = useId()
  const [openAction, setOpenAction] = useState<ReviewAction | null>(null)
  const [withdrawsStepId, setWithdrawsStepId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const requestReveal = useAnnotationUiStore((state) => state.requestReveal)
  const status = annotationStatus(annotation)
  const withdrawals = withdrawalsByStepId(annotation.reviewThread)
  const availableActions = reviewActions.filter(
    (action) => action !== 'withdraw' && (action !== 'start-review' || status === 'proposed'),
  )

  const openForm = (action: ReviewAction, stepToWithdrawId: string | null = null) => {
    setStatusMessage(null)
    setWithdrawsStepId(stepToWithdrawId)
    setOpenAction(action)
  }
  const closeForm = () => {
    setOpenAction(null)
    setWithdrawsStepId(null)
  }

  const handleSubmit = (values: ReviewStepFormValues) => {
    if (!openAction) return
    const wasSaved = onAddStep(openAction, values, withdrawsStepId ?? undefined)
    setStatusMessage(
      wasSaved
        ? `${reviewActionButtonLabels[openAction]} saved on this device.`
        : `${reviewActionButtonLabels[openAction]} added for this session only: your browser did not allow saving it.`,
    )
    closeForm()
  }

  return (
    <article aria-labelledby={titleId} className="rounded-xl border border-border p-4">
      <div className="flex items-start gap-2.5">
        <AnnotationKindSwatch kind={annotation.kind} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <h3
            id={titleId}
            className="font-heading text-base leading-snug font-semibold text-pretty"
          >
            {annotation.title}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>
              {annotationKindLabels[annotation.kind]} · by {annotation.creator.name}
            </span>
            <ReviewStatusLabel status={status} />
            {annotation.isIllustrative ? <span>Illustrative example</span> : null}
          </p>
          <p className="mt-2 text-sm text-pretty">{annotationExcerpt(annotation.text)}</p>
        </div>
      </div>

      {annotation.reviewThread.length > 0 ? (
        <ol aria-label="Review so far" className="mt-3 space-y-2 border-l border-border pl-3">
          {annotation.reviewThread.map((step) => {
            const withdrawal = withdrawals.get(step.id)
            const stepSummary = `${step.authorName} ${reviewActionVerbs[step.action]}`
            return (
              <li key={step.id} className="text-sm">
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{step.authorName}</span>{' '}
                  {reviewActionVerbs[step.action]} ·{' '}
                  <time dateTime={step.createdAt}>{formatSceneDate(step.createdAt)}</time>
                  {step.isIllustrative ? ' · illustrative' : null}
                  {withdrawal ? (
                    <span className="font-medium"> · withdrawn by {withdrawal.authorName}</span>
                  ) : null}
                </p>
                {step.text ? (
                  <p
                    className={
                      withdrawal ? 'mt-0.5 text-pretty text-muted-foreground' : 'mt-0.5 text-pretty'
                    }
                  >
                    {step.text}
                  </p>
                ) : null}
                {!openAction && isReviewStepWithdrawable(step, annotation.reviewThread) ? (
                  <Button
                    variant="link"
                    size="xs"
                    className="h-auto px-0"
                    aria-label={`Withdraw: ${stepSummary}`}
                    onClick={() => openForm('withdraw', step.id)}
                  >
                    Withdraw
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">No one has reviewed it yet.</p>
      )}

      <div className="mt-3 space-y-3">
        {openAction ? (
          <ReviewStepForm
            action={openAction}
            noteTitle={annotation.title}
            onSubmit={handleSubmit}
            onCancel={closeForm}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {availableActions.map((action) => (
              <Button
                key={action}
                variant={action === 'reply' ? 'ghost' : 'outline'}
                size="sm"
                onClick={() => openForm(action)}
              >
                {reviewActionButtonLabels[action]}
              </Button>
            ))}
            <Button
              variant="link"
              size="sm"
              render={<Link to="/" search={{ panel: 'notes' }} />}
              onClick={() => requestReveal(annotation.id)}
            >
              <MapPinIcon aria-hidden="true" />
              Show on map
            </Button>
          </div>
        )}
        {/* Said aloud too: the form closes, so the outcome needs its own announcement. */}
        <p role="status" className="text-xs text-muted-foreground">
          {statusMessage}
        </p>
      </div>
    </article>
  )
}
