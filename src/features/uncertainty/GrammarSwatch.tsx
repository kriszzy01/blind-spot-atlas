import { cn } from '@/lib/utils'

/** What the map draws, by meaning: the swatch shows exactly that look. */
export type GrammarSwatchKind =
  | 'not-observed'
  | 'possibly-cloud'
  | 'out-of-range'
  | 'enlarged-pixels'

/** A 16 × 12 box, the shared size of every grammar swatch. */
const SWATCH_BOX_CLASS_NAME =
  'relative h-3 w-4 shrink-0 overflow-hidden rounded-[2px] border border-border bg-muted'

/**
 * One symbol of the map's visual grammar, drawn from the same tokens as the map, so the
 * panel can never describe a look the map doesn't use. Decorative: always beside a name.
 */
export function GrammarSwatch({
  kind,
  className,
}: {
  kind: GrammarSwatchKind
  className?: string
}) {
  switch (kind) {
    case 'not-observed':
      return (
        <span
          aria-hidden="true"
          className={cn(SWATCH_BOX_CLASS_NAME, 'grammar-nodata-hatch', className)}
        />
      )
    case 'possibly-cloud':
      return (
        <span
          aria-hidden="true"
          className={cn(SWATCH_BOX_CLASS_NAME, 'grammar-lowconfidence-stipple', className)}
        />
      )
    case 'out-of-range':
      // Like the map: the muted veil outside (left), the study area inside (right, page
      // colour), and between them the outline's dark dashes over its light line.
      return (
        <span
          aria-hidden="true"
          className={cn(SWATCH_BOX_CLASS_NAME, 'bg-background', className)}
          style={{
            backgroundImage: [
              'repeating-linear-gradient(to bottom, var(--grammar-coverage-edge-color) 0 3px, transparent 3px 5px)',
              'linear-gradient(var(--grammar-coverage-edge-halo), var(--grammar-coverage-edge-halo))',
              'linear-gradient(var(--grammar-out-of-range-veil), var(--grammar-out-of-range-veil))',
            ].join(', '),
            backgroundSize: '2px 100%, 2px 100%, 6px 100%',
            backgroundPosition: '6px 0, 6px 0, 0 0',
            backgroundRepeat: 'no-repeat',
          }}
        />
      )
    case 'enlarged-pixels':
      // Four hard-edged blocks: the look of enlarged pixels, in neutral tones.
      return (
        <span
          aria-hidden="true"
          className={cn(SWATCH_BOX_CLASS_NAME, 'grid grid-cols-2', className)}
        >
          <span className="bg-foreground/15" />
          <span className="bg-foreground/45" />
          <span className="bg-foreground/35" />
          <span className="bg-foreground/20" />
        </span>
      )
  }
}
