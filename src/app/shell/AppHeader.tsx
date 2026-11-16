import { Link } from '@tanstack/react-router'
import { APP_NAME } from '@/app/config'

const navigationItems = [
  { to: '/', label: 'Map' },
  { to: '/review', label: 'Review' },
  { to: '/about', label: 'About' },
] as const

/** Top bar: project name and primary navigation. */
export function AppHeader() {
  return (
    <header className="flex items-center justify-between gap-6 border-b border-border px-[var(--space-gutter)] py-3">
      <p className="font-heading text-lg font-semibold tracking-tight">{APP_NAME}</p>
      <nav aria-label="Primary">
        <ul className="flex items-center gap-1">
          {navigationItems.map((navigationItem) => (
            <li key={navigationItem.to}>
              <Link
                to={navigationItem.to}
                className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:text-foreground data-[status=active]:underline data-[status=active]:underline-offset-4"
                activeOptions={{ exact: true, includeSearch: false }}
              >
                {navigationItem.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
