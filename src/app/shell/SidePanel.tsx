import { GripHorizontalIcon } from 'lucide-react'
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { SHEET_HALF_SNAP_FRACTION, type SheetSnap, useSheetStore } from '@/app/shell/sheet-store'
import { useIsSmallScreen } from '@/lib/small-screen'
import { cn } from '@/lib/utils'

/**
 * Height of the peek visible when the sheet is collapsed: handle plus the panel title,
 * so people can still tell what the sheet is. Keep in sync with the --sheet-peek token
 * (tokens.css), which drives the collapsed utility used on small screens.
 */
const COLLAPSED_PEEK_PX = 52
/** Below this drag distance a pointer release counts as a tap, not a drag. */
const TAP_THRESHOLD_PX = 8

// All snap positions use the CSS `translate` property (as Tailwind's translate utilities
// do), and so does the inline drag offset, so the two replace each other instead of adding.
const SNAP_CLASSES: Record<SheetSnap, string> = {
  full: 'max-md:translate-y-0',
  // 42% = SHEET_HALF_SNAP_FRACTION (Tailwind needs the literal).
  half: 'max-md:translate-y-[42%]',
  collapsed: 'max-md:sheet-collapsed',
}

interface SidePanelProps {
  children?: ReactNode
}

/**
 * Layer panel. Desktop and tablet: a scrolling aside beside the map. Small screens: a
 * floating bottom sheet over the full-screen map that snaps between collapsed, half and
 * full. Tap or press Enter/Space on the handle to cycle, or drag it.
 */
export function SidePanel({ children }: SidePanelProps) {
  const headingId = useId()
  const bodyId = useId()
  const asideRef = useRef<HTMLElement>(null)
  const dragStateRef = useRef<{ startY: number; startTranslate: number } | null>(null)
  /** A drag ends with a click event too; this stops that click from also cycling the snap. */
  const ignoreNextClickRef = useRef(false)
  const [dragTranslate, setDragTranslate] = useState<number | null>(null)
  const { snap, setSnap, cycleSnap } = useSheetStore()
  const isSmallScreen = useIsSmallScreen()
  const isCollapsedSheet = isSmallScreen && snap === 'collapsed'
  const [sheetHeight, setSheetHeight] = useState(0)

  // The sheet's height, kept up to date (rotation, resize), for the half-snap padding below.
  useEffect(() => {
    const aside = asideRef.current
    if (!aside || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSheetHeight(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height)
    })
    observer.observe(aside)
    return () => observer.disconnect()
  }, [])

  const snapToTranslate = (snapPoint: SheetSnap, height: number): number => {
    switch (snapPoint) {
      case 'full':
        return 0
      case 'half':
        return height * SHEET_HALF_SNAP_FRACTION
      case 'collapsed':
        return height - COLLAPSED_PEEK_PX
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const aside = asideRef.current
    if (!aside) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const asideHeight = aside.getBoundingClientRect().height
    const currentTranslate =
      dragTranslate ?? snapToTranslate(useSheetStore.getState().snap, asideHeight)
    dragStateRef.current = { startY: event.clientY, startTranslate: currentTranslate }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const dragState = dragStateRef.current
    const aside = asideRef.current
    if (!dragState || !aside) {
      return
    }
    // Ignore jitter under the tap threshold, so a tap never nudges the sheet.
    if (Math.abs(event.clientY - dragState.startY) < TAP_THRESHOLD_PX) {
      return
    }
    const asideHeight = aside.getBoundingClientRect().height
    const nextTranslate = Math.min(
      Math.max(dragState.startTranslate + (event.clientY - dragState.startY), 0),
      asideHeight - COLLAPSED_PEEK_PX,
    )
    setDragTranslate(nextTranslate)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const dragState = dragStateRef.current
    const aside = asideRef.current
    dragStateRef.current = null
    if (!dragState || !aside) {
      return
    }
    // A tap is left to the click handler, which also serves Enter and Space.
    if (Math.abs(event.clientY - dragState.startY) < TAP_THRESHOLD_PX) {
      return
    }
    ignoreNextClickRef.current = true
    const asideHeight = aside.getBoundingClientRect().height
    const releasedAt = dragTranslate ?? dragState.startTranslate
    setDragTranslate(null)
    if (releasedAt < asideHeight * 0.18) {
      setSnap('full')
    } else if (releasedAt > asideHeight * 0.72) {
      setSnap('collapsed')
    } else {
      setSnap('half')
    }
  }

  const handleClick = () => {
    if (ignoreNextClickRef.current) {
      ignoreNextClickRef.current = false
      return
    }
    cycleSnap()
  }

  const isDragging = dragTranslate !== null
  // Half-raised (or mid-drag), the sheet is pushed partly below the screen but keeps its full
  // height, so its scroll body runs past the screen edge too. Padding the body by the hidden
  // part lets the end of either tab scroll up into view. Collapsed, the body is inert.
  const hiddenBelowScreenPx =
    !isSmallScreen || snap === 'collapsed'
      ? 0
      : (dragTranslate ?? (snap === 'half' ? sheetHeight * SHEET_HALF_SNAP_FRACTION : 0))

  return (
    <aside
      ref={asideRef}
      aria-labelledby={headingId}
      style={isDragging ? { translate: `0 ${dragTranslate}px` } : undefined}
      className={cn(
        'flex flex-col border-border bg-background',
        // Desktop / tablet: scrolling column beside the map. `relative` keeps absolutely
        // positioned children (e.g. sr-only labels) inside the scroller, not the page.
        'md:relative md:overflow-y-auto md:border-l md:p-[var(--space-panel)]',
        // Less space under the last line than around the content (16 px, not 24), so the Layers
        // tab fits a 900 px-high window without a sliver of scroll.
        'md:pb-4',
        // Small screens: floating sheet over the full-screen map.
        'max-md:fixed max-md:inset-x-3 max-md:top-20 max-md:bottom-3 max-md:z-20 max-md:overflow-hidden max-md:rounded-2xl max-md:border max-md:shadow-xl',
        // Animate snaps, but follow the finger exactly while dragging.
        isDragging ? 'transition-none' : 'max-md:transition-transform max-md:duration-300',
        'max-md:ease-out motion-reduce:transition-none',
        SNAP_CLASSES[snap],
      )}
    >
      <button
        type="button"
        aria-label="Map panel"
        aria-expanded={snap !== 'collapsed'}
        aria-controls={bodyId}
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStateRef.current = null
          setDragTranslate(null)
        }}
        className="mx-auto mt-2 mb-1 flex w-full touch-none items-center justify-center rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden"
      >
        <span className="h-1.5 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
        <GripHorizontalIcon
          aria-hidden="true"
          className="absolute size-4 text-muted-foreground/60"
        />
      </button>
      <div
        id={bodyId}
        // Collapsed below the screen edge: keep its controls out of the tab order and away
        // from screen readers, so focus never lands somewhere nobody can see.
        inert={isCollapsedSheet}
        style={
          hiddenBelowScreenPx > 0
            ? { paddingBottom: `calc(var(--space-panel) + ${Math.round(hiddenBelowScreenPx)}px)` }
            : undefined
        }
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain max-md:px-[var(--space-panel)] max-md:pb-[var(--space-panel)] md:contents"
      >
        <h1 id={headingId} className="sr-only">
          Map panel
        </h1>
        {children}
      </div>
    </aside>
  )
}
