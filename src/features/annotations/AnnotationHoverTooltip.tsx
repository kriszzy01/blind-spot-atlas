import { Tooltip, TooltipContent } from '@/design-system/components/ui/tooltip'
import type { PopupAnchor } from '@/features/annotations/AnnotationPopup'
import { annotationKindLabels, describeSourceImage } from '@/features/annotations/annotation-format'
import type { Annotation } from '@/features/annotations/annotation-schema'

interface AnnotationHoverTooltipProps {
  annotation: Annotation
  isStale: boolean
  /** The hovered marker's position on screen. */
  anchor: PopupAnchor
}

/**
 * The label shown while a marker is hovered: the title on one line (cut with an ellipsis;
 * the popup and list show it in full) and a second line with the kind, blind-spot flag
 * and, for faded notes, the image it was made on. Pointer-only: the list is the keyboard
 * route, and a tap opens the popup.
 */
export function AnnotationHoverTooltip({
  annotation,
  isStale,
  anchor,
}: AnnotationHoverTooltipProps) {
  const details = [
    annotationKindLabels[annotation.kind],
    annotation.isBlindSpot ? 'Blind spot' : null,
    isStale ? describeSourceImage(annotation) : null,
  ].filter((detail) => detail !== null)

  return (
    <Tooltip open>
      {/* Hidden from assistive tech: it repeats the marker's note for pointer users only;
          the Notes list is the accessible route to the same text. */}
      <TooltipContent
        aria-hidden="true"
        anchor={anchor}
        side="top"
        sideOffset={18}
        collisionPadding={8}
      >
        <span className="flex max-w-56 min-w-0 flex-col">
          <span className="truncate font-medium">{annotation.title}</span>
          <span className="truncate opacity-75">{details.join(' · ')}</span>
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
