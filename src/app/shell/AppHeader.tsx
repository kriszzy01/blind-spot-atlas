import { Link } from '@tanstack/react-router'
import { APP_NAME, APP_TAGLINE } from '@/app/config'
import { ThemeToggle } from '@/app/shell/ThemeToggle'

const navigationItems = [
  { to: '/', label: 'Map' },
  { to: '/review', label: 'Review' },
  { to: '/about', label: 'About' },
] as const

/**
 * Top bar: hatched mark, project name and primary navigation.
 * Below 448 px the spacing tightens; below 384 px the name is hidden visually (kept for screen
 * readers, and the hatched mark stays as the home link), so three nav items fit a 320 px screen.
 */
export function AppHeader() {
  return (
    <header className="flex h-12 items-center justify-between gap-4 border-b border-border px-[var(--space-gutter)] max-[28rem]:gap-2 max-[28rem]:px-4">
      <Link to="/" className="flex min-w-0 items-center gap-2.5">
        <span className="relative" aria-hidden="true">
          <span className="grammar-nodata-hatch block size-5 rounded-[5px] ring-1 ring-border" />
          <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-[2px] bg-brand" />
        </span>
        <span className="font-heading text-base font-semibold tracking-tight whitespace-nowrap max-[24rem]:sr-only">
          {APP_NAME}
        </span>
        <span className="hidden text-xs text-muted-foreground xl:inline">{APP_TAGLINE}</span>
      </Link>
      <div className="flex items-center gap-1">
        <nav aria-label="Primary">
          <ul className="flex items-center gap-1">
            {navigationItems.map((navigationItem) => (
              <li key={navigationItem.to}>
                <Link
                  to={navigationItem.to}
                  className="rounded-md px-3 py-1.5 text-sm max-[28rem]:px-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:font-medium data-[status=active]:text-foreground data-[status=active]:underline data-[status=active]:underline-offset-4"
                  activeOptions={{ exact: true, includeSearch: false }}
                >
                  {navigationItem.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  )
}
