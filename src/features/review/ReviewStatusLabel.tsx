import { CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, CircleDotIcon } from 'lucide-react'
import type { AnnotationStatus } from '@/features/annotations/annotation-schema'
import { cn } from '@/lib/utils'

/** How each status is named on screen. */
export const reviewStatusLabels: Record<AnnotationStatus, string> = {
  proposed: 'Proposed',
  'under-review': 'Under review',
  accepted: 'Accepted',
  contested: 'Contested',
}

const statusIcons = {
  proposed: CircleDashedIcon,
  'under-review': CircleDotIcon,
  accepted: CircleCheckIcon,
  contested: CircleAlertIcon,
} satisfies Record<AnnotationStatus, unknown>

/**
 * A note's review status as a small label: an icon and its name, in neutral tones, so it reads
 * by shape and word, never by colour alone, and never competes with the note's kind.
 */
export function ReviewStatusLabel({
  status,
  className,
}: {
  status: AnnotationStatus
  className?: string
}) {
  const Icon = statusIcons[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border px-1.5 text-xs font-medium text-foreground',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3" />
      {reviewStatusLabels[status]}
    </span>
  )
}
