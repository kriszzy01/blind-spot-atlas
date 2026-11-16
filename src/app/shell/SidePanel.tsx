import type { ReactNode } from 'react'
import { APP_TAGLINE } from '@/app/config'

interface SidePanelProps {
  children?: ReactNode
}

/** Side panel for layers, data cards and annotations. */
export function SidePanel({ children }: SidePanelProps) {
  return (
    <aside
      aria-labelledby="side-panel-heading"
      className="overflow-y-auto border-t border-border p-[var(--space-panel)] md:border-t-0 md:border-l"
    >
      <h1 id="side-panel-heading" className="font-heading text-xl font-semibold tracking-tight">
        Layers
      </h1>
      <p className="mt-2 mb-4 text-sm text-muted-foreground">{APP_TAGLINE}</p>
      {children}
    </aside>
  )
}
