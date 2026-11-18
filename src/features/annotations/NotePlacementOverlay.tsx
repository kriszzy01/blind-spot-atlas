import { CrosshairIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/design-system/components/ui/button'

interface NotePlacementOverlayProps {
  /** Whether the map centre (under the crosshair) is inside the study area. */
  isCentreInStudyArea: boolean
  onPlaceHere: () => void
  onCancel: () => void
}

/**
 * Shown while choosing where a note goes: a crosshair at the map centre and a bar with
 * "Place here". Works the same by mouse, touch and keyboard (pan the map with the arrow
 * keys, then press the button); clicking the map places the note there directly.
 */
export function NotePlacementOverlay({
  isCentreInStudyArea,
  onPlaceHere,
  onCancel,
}: NotePlacementOverlayProps) {
  const placeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    placeButtonRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-10 grid size-10 -translate-1/2 place-items-center rounded-full bg-background/80 text-foreground shadow-md ring-1 ring-border"
      >
        <CrosshairIcon className="size-6" strokeWidth={1.5} />
      </div>
      <section
        aria-label="Place a note"
        className="absolute inset-x-3 bottom-10 z-20 mx-auto flex max-w-md flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-background/95 p-3 text-xs shadow-lg backdrop-blur-sm max-md:top-20 max-md:bottom-auto"
      >
        <p aria-live="polite" className="min-w-0 flex-1 text-pretty">
          {isCentreInStudyArea
            ? 'Move the map to aim the crosshair (arrow keys work), or click the spot.'
            : 'The crosshair is outside the study area (dashed outline). Notes stay inside it.'}
        </p>
        <span className="flex gap-2">
          <Button
            ref={placeButtonRef}
            size="sm"
            disabled={!isCentreInStudyArea}
            onClick={onPlaceHere}
          >
            Place here
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </span>
      </section>
    </>
  )
}
