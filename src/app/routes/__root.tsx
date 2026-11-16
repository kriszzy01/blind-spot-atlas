import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AppHeader } from '@/app/shell/AppHeader'
import { TooltipProvider } from '@/design-system/components/ui/tooltip'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="grid h-dvh grid-rows-[auto_1fr] bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <AppHeader />
        <main id="main-content" className="min-h-0">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  )
}
