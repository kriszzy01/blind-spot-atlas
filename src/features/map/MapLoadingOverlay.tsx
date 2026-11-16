import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** Waits this long before showing, so cached scenes that load instantly don't flash. */
export const LOADING_OVERLAY_SHOW_DELAY_MS = 150
/** After this long, the message explains that the wait is expected. */
export const LOADING_OVERLAY_SLOW_AFTER_MS = 20_000

export interface LoadingMessage {
  /** Short status, e.g. "Loading satellite imagery". */
  title: string
  /** What is loading or why it takes time, e.g. "Sentinel-2 · 27 Oct 2026 · 10 m". */
  detail: string
}

interface MapLoadingOverlayProps {
  isLoading: boolean
  loadingMessage: LoadingMessage
  /** Shown instead once loading passes LOADING_OVERLAY_SLOW_AFTER_MS. */
  slowLoadingMessage: LoadingMessage
}

/**
 * Light blur over the map with a status card and a left-to-right sweep while data loads.
 * Never blocks the map: pointer events pass through, so people can keep panning.
 */
export function MapLoadingOverlay({
  isLoading,
  loadingMessage,
  slowLoadingMessage,
}: MapLoadingOverlayProps) {
  const [isShown, setIsShown] = useState(false)
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    if (!isLoading) {
      setIsShown(false)
      setIsSlow(false)
      return
    }
    const showTimer = window.setTimeout(() => setIsShown(true), LOADING_OVERLAY_SHOW_DELAY_MS)
    const slowTimer = window.setTimeout(() => setIsSlow(true), LOADING_OVERLAY_SLOW_AFTER_MS)
    return () => {
      window.clearTimeout(showTimer)
      window.clearTimeout(slowTimer)
    }
  }, [isLoading])

  const visibleMessage = isSlow ? slowLoadingMessage : loadingMessage

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-background/15 backdrop-blur-xs transition-opacity duration-200 ease-out',
        isShown ? 'opacity-100' : 'opacity-0',
      )}
    >
      {/* The sweep: compositor-only (transform), and hidden for reduced motion. */}
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-background/35 to-transparent motion-reduce:hidden',
          isShown && 'animate-map-loading-sweep',
        )}
      />
      {/* Always mounted, so screen readers announce the message when it changes. */}
      <div
        role="status"
        className={cn(
          'relative flex w-72 max-w-[calc(100%-2rem)] items-start gap-3 rounded-lg border border-border bg-background px-3.5 py-3 text-foreground shadow-sm',
          !isShown && 'sr-only',
        )}
      >
        {isShown ? (
          <>
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rounded-full bg-foreground ring-4 ring-foreground/10"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{visibleMessage.title}</span>
              <span className="mt-0.5 block text-xs text-pretty text-muted-foreground tabular-nums">
                {visibleMessage.detail}
              </span>
            </span>
          </>
        ) : null}
      </div>
    </div>
  )
}
