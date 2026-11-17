import { Clock3Icon } from 'lucide-react'
import { annotationKindColorVars } from '@/features/annotations/annotation-format'
import { annotationKindIcons } from '@/features/annotations/annotation-kind-icons'
import type { AnnotationKind } from '@/features/annotations/annotation-schema'
import { cn } from '@/lib/utils'

interface AnnotationKindSwatchProps {
  kind: AnnotationKind
  /** "sm" (16 px) sits in the legend's swatch column; "md" (20 px) in lists and the popup. */
  size?: 'sm' | 'md'
  /** Draws the "made on another image" look: faded, with a small clock. */
  isStale?: boolean
  /** Grey instead of the kind's hue: for explaining a state, not a kind. */
  isNeutral?: boolean
  className?: string
}

/** A note kind's badge (ring and icon in the kind's hue), matching the map marker. Decorative. */
export function AnnotationKindSwatch({
  kind,
  size = 'md',
  isStale = false,
  isNeutral = false,
  className,
}: AnnotationKindSwatchProps) {
  const KindIcon = annotationKindIcons[kind]
  return (
    <span
      aria-hidden="true"
      className={cn('relative grid shrink-0', size === 'sm' ? 'size-4' : 'size-5', className)}
    >
      <span
        className={cn(
          'grid size-full place-items-center rounded-full border-[1.5px] border-current bg-background',
          isNeutral && 'text-muted-foreground',
          isStale && 'opacity-(--grammar-stale-opacity)',
        )}
        style={isNeutral ? undefined : { color: `var(${annotationKindColorVars[kind]})` }}
      >
        <KindIcon className={size === 'sm' ? 'size-2.5' : 'size-3'} strokeWidth={2.5} />
      </span>
      {isStale ? (
        <span
          className={cn(
            'absolute grid place-items-center rounded-full bg-background text-foreground ring-1 ring-muted-foreground',
            // The small size sits in the legend's column, so its clock stays clear of the label.
            size === 'sm' ? '-right-0.5 -bottom-0.5 size-2' : '-right-1 -bottom-1 size-2.5',
          )}
        >
          <Clock3Icon className={size === 'sm' ? 'size-1.5' : 'size-2'} strokeWidth={2.5} />
        </span>
      ) : null}
    </span>
  )
}
