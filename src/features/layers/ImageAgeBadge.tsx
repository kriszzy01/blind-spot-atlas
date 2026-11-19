import { describeImageAge, STALE_IMAGE_AFTER_DAYS } from '@/features/layers/scene-format'
import { cn } from '@/lib/utils'

/**
 * How old the image on the map is, from today. Past 30 days it takes the StaleData badge
 * (the same warm badge as notes made on another image); younger, a quiet outline. The
 * stale meaning is also in text, so it never rests on colour or a hover-only title.
 */
export function ImageAgeBadge({
  acquiredAt,
  className,
}: {
  acquiredAt: string
  className?: string
}) {
  const { label, isStale } = describeImageAge(acquiredAt)
  return (
    <span
      className={cn(
        'rounded-sm px-1 text-xs whitespace-nowrap tabular-nums',
        isStale
          ? 'bg-(--grammar-stale-badge-background) text-(--grammar-stale-badge-foreground)'
          : 'border border-border text-muted-foreground',
        className,
      )}
    >
      {label}
      {isStale ? <span className="sr-only">, older than {STALE_IMAGE_AFTER_DAYS} days</span> : null}
    </span>
  )
}
