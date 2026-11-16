import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { createAppRouter } from '@/app/router'

/** Renders the full app at a given path using an in-memory router. */
export function renderRoute(initialPath: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }))
  return { router, ...render(<RouterProvider router={router} />) }
}
