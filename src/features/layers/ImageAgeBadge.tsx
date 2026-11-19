import { describeImageAge, STALE_IMAGE_AFTER_DAYS } from '@/features/layers/scene-format'
import { cn } from '@/lib/utils'

/**
 * How old the image on the map is, from today, set inline in a details line. Younger than
 * 30 days it is plain text in the line's own style; past 30 days it takes the StaleData chip
 * (the same warm colours as notes made on another image), and says so in hidden text too, so
 * the stale meaning never rests on colour alone.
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
        'whitespace-nowrap tabular-nums',
        isStale &&
          'rounded-sm bg-(--grammar-stale-badge-background) px-1 text-(--grammar-stale-badge-foreground)',
        className,
      )}
    >
      {label}
      {isStale ? <span className="sr-only">, older than {STALE_IMAGE_AFTER_DAYS} days</span> : null}
    </span>
  )
}
