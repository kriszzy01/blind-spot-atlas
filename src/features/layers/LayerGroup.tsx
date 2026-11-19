import type { ReactNode } from 'react'
import { useId } from 'react'

interface LayerGroupProps {
  /** Group name, e.g. "Imagery". */
  title: string
  /** A small control on the heading's row, e.g. the imagery on/off switch. */
  action?: ReactNode
  /** A short summary after the title, in normal case: "3 of 175 passes, last 12 months". */
  detail?: string
  children: ReactNode
}

/**
 * A named group of layer controls (Imagery, Biodiversity, Air quality). Only groups
 * with at least one layer are rendered — empty groups would promise data we don't have.
 */
export function LayerGroup({ title, action, detail, children }: LayerGroupProps) {
  const headingId = useId()
  return (
    // A hairline between groups, no boxes. 16 px either side of it: more than any gap inside a
    // group, so the sections read as sections, and the tab still fits a 900 px-high window.
    <section
      aria-labelledby={headingId}
      className="mt-4 space-y-2 border-t border-border pt-4 first:mt-0 first:border-t-0 first:pt-0"
    >
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <h2
          id={headingId}
          className="text-xs font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase"
        >
          {title}
          {detail ? (
            <span className="font-normal tracking-normal normal-case"> · {detail}</span>
          ) : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
