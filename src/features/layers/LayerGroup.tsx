import type { ReactNode } from 'react'
import { useId } from 'react'

interface LayerGroupProps {
  /** Group name, e.g. "Imagery". */
  title: string
  /** A small control on the heading's row, e.g. the imagery on/off switch. */
  action?: ReactNode
  children: ReactNode
}

/**
 * A named group of layer controls (Imagery, Biodiversity, Air quality). Only groups
 * with at least one layer are rendered — empty groups would promise data we don't have.
 */
export function LayerGroup({ title, action, children }: LayerGroupProps) {
  const headingId = useId()
  return (
    // Clear space between groups and no boxes: the labels do the separating. Tight (20 px) keeps
    // the Layers tab from scrolling on most laptop screens.
    <section aria-labelledby={headingId} className="mt-5 space-y-2 first:mt-0">
      <div className="flex min-h-5 items-center justify-between gap-3">
        <h2
          id={headingId}
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
