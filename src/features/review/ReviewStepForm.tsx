import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useId, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/design-system/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/design-system/components/ui/field'
import { Input } from '@/design-system/components/ui/input'
import { Textarea } from '@/design-system/components/ui/textarea'
import type { ReviewAction } from '@/features/annotations/annotation-schema'
import {
  isReviewTextRequired,
  type ReviewStepFormValues,
  reviewActionButtonLabels,
  reviewStepFormSchema,
  reviewTextLabels,
} from '@/features/review/review-format'

interface ReviewStepFormProps {
  action: ReviewAction
  /** The note's title, for the form's accessible name. */
  noteTitle: string
  onSubmit: (values: ReviewStepFormValues) => void
  onCancel: () => void
}

/**
 * The form for one review step: your name, and why. A reason is required to contest or reply.
 * Built like the add-note form: errors linked to their fields, focus moved to the first one.
 * Focus starts on the name, since the form opens from a button.
 */
export function ReviewStepForm({ action, noteTitle, onSubmit, onCancel }: ReviewStepFormProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ReviewStepFormValues>({
    resolver: zodResolver(reviewStepFormSchema(action)),
    defaultValues: { authorName: '', text: '' },
  })
  useEffect(() => {
    setFocus('authorName')
  }, [setFocus])
  const fieldId = (name: string) => `${formId}-${name}`
  const errorId = (name: string) => `${formId}-${name}-error`

  return (
    <form
      ref={formRef}
      aria-label={`${reviewActionButtonLabels[action]}: ${noteTitle}`}
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-3 rounded-lg border border-border bg-muted/40 p-3"
    >
      <Field data-invalid={errors.authorName ? true : undefined}>
        <FieldLabel htmlFor={fieldId('authorName')}>Your name</FieldLabel>
        <Input
          id={fieldId('authorName')}
          autoComplete="name"
          required
          aria-invalid={errors.authorName ? true : undefined}
          aria-describedby={errors.authorName ? errorId('authorName') : undefined}
          {...register('authorName')}
        />
        <FieldError id={errorId('authorName')} errors={[errors.authorName]} />
      </Field>
      <Field data-invalid={errors.text ? true : undefined}>
        <FieldLabel htmlFor={fieldId('text')}>{reviewTextLabels[action]}</FieldLabel>
        <Textarea
          id={fieldId('text')}
          rows={3}
          required={isReviewTextRequired(action)}
          aria-invalid={errors.text ? true : undefined}
          aria-describedby={errors.text ? errorId('text') : undefined}
          {...register('text')}
        />
        <FieldError id={errorId('text')} errors={[errors.text]} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          {reviewActionButtonLabels[action]}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
