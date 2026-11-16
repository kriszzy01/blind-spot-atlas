import type { ReactNode } from 'react'

/** Stand-in for MapView in route tests: keeps the Map region and overlays, skips MapLibre and its canvas. */
export function MapView({ children }: { children?: ReactNode }) {
  return <section aria-label="Map">{children}</section>
}
