import type { ReactNode } from 'react'

interface PagePlaceholderProps {
  title: string
  children: ReactNode
}

/** Simple text page used by routes that are not built yet. */
export function PagePlaceholder({ title, children }: PagePlaceholderProps) {
  return (
    <article className="mx-auto max-w-prose px-[var(--space-gutter)] py-12">
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">{title}</h1>
      <p className="mt-4 text-muted-foreground">{children}</p>
    </article>
  )
}
