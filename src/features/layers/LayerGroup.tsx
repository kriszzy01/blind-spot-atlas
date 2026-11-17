import type { ReactNode } from 'react'
import { useId } from 'react'

interface LayerGroupProps {
  /** Group name, e.g. "Imagery". */
  title: string
  children: ReactNode
}

/**
 * A named group of layer controls (Imagery, Biodiversity, Air quality). Only groups
 * with at least one layer are rendered — empty groups would promise data we don't have.
 */
export function LayerGroup({ title, children }: LayerGroupProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mt-5 space-y-3 first:mt-0">
      <h2
        id={headingId}
        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}
