import { Link } from '@tanstack/react-router'
import { BookOpenIcon } from 'lucide-react'

/** The anchor on the About page that MethodLink points at. */
export const SOURCES_AND_METHOD_ANCHOR = 'sources-and-method'

/** The Layers tab's last line: where every layer comes from and how the scenes were picked. */
export function MethodLink() {
  return (
    <div className="mt-8">
      <Link
        to="/about"
        hash={SOURCES_AND_METHOD_ANCHOR}
        className="inline-flex items-center gap-1.5 text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <BookOpenIcon aria-hidden="true" className="size-4" />
        Sources and method
      </Link>
      <p className="mt-1 text-xs text-pretty text-muted-foreground">
        Where every layer comes from, and how the scenes were picked.
      </p>
    </div>
  )
}
