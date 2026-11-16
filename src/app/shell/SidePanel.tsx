import { APP_TAGLINE } from '@/app/config'

/** Side panel for layers, data cards and annotations. Empty until later steps. */
export function SidePanel() {
  return (
    <aside
      aria-labelledby="side-panel-heading"
      className="overflow-y-auto border-t border-border p-[var(--space-panel)] md:border-t-0 md:border-l"
    >
      <h1 id="side-panel-heading" className="font-heading text-xl font-semibold tracking-tight">
        Layers
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{APP_TAGLINE}</p>
    </aside>
  )
}
