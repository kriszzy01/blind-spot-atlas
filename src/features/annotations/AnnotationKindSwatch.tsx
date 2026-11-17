import { annotationMarkerShapes } from '@/features/annotations/annotation-marker-shapes'
import type { AnnotationKind } from '@/features/annotations/annotation-schema'
import { cn } from '@/lib/utils'

interface AnnotationKindSwatchProps {
  kind: AnnotationKind
  className?: string
}

/** A note kind's marker shape as a small SVG, matching the map icon. Decorative. */
export function AnnotationKindSwatch({ kind, className }: AnnotationKindSwatchProps) {
  const shape = annotationMarkerShapes[kind]
  const paint = shape.isFilled
    ? { fill: 'currentColor', stroke: 'none' }
    : { fill: 'none', stroke: 'currentColor', strokeWidth: 0.11, strokeLinejoin: 'round' as const }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1 1"
      className={cn('size-4 shrink-0', className)}
      style={{ color: 'var(--annotation-marker-color)' }}
    >
      {shape.form === 'circle' ? (
        <circle cx={0.5} cy={0.5} r={shape.radius} {...paint} />
      ) : (
        <polygon points={shape.points.map(([x, y]) => `${x},${y}`).join(' ')} {...paint} />
      )}
    </svg>
  )
}
