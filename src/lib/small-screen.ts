import { useSyncExternalStore } from 'react'

/** Matches Tailwind's `max-md` variant (below the 48rem `md` breakpoint). */
const SMALL_SCREEN_QUERY = '(width < 48rem)'

function getSmallScreenQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(SMALL_SCREEN_QUERY) : null
}

/** True below the `md` breakpoint, where the layer panel is a bottom sheet. */
export function isSmallScreen(): boolean {
  return getSmallScreenQuery()?.matches ?? false
}

function subscribeToSmallScreen(onChange: () => void): () => void {
  const smallScreenQuery = getSmallScreenQuery()
  smallScreenQuery?.addEventListener('change', onChange)
  return () => smallScreenQuery?.removeEventListener('change', onChange)
}

/** Live version of isSmallScreen for components that must react to resizing. */
export function useIsSmallScreen(): boolean {
  return useSyncExternalStore(subscribeToSmallScreen, isSmallScreen, () => false)
}
