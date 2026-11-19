import { CrosshairIcon, PanelRightIcon, XIcon } from 'lucide-react'
import type { RefObject } from 'react'
import { Button } from '@/design-system/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from '@/design-system/components/ui/popover'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import {
  annotationExcerpt,
  annotationKindLabels,
  describeSourceImage,
} from '@/features/annotations/annotation-format'
import { type Annotation, annotationStatus } from '@/features/annotations/annotation-schema'
import { ReviewStatusLabel } from '@/features/review/ReviewStatusLabel'

/** A point on screen the popup hangs from (Base UI positions against it). */
export interface PopupAnchor {
  getBoundingClientRect: () => DOMRect
}

interface AnnotationPopupProps {
  annotation: Annotation
  /** The note was made on a different image from the one on screen. */
  isStale: boolean
  /** The marker's position on screen; a new object repositions the popup. */
  anchor: PopupAnchor
  /** Where focus returns on close (the map canvas the marker was clicked on). */
  finalFocus: RefObject<HTMLElement | null>
  onClose: () => void
  /** Flies the map to the note's stored view. */
  onLocate: () => void
  /** Opens the note in the panel's Notes tab. */
  onMoreInPanel: () => void
}

/**
 * The card that opens when a marker is clicked: kind, title and the first sentence, with
 * explicit next steps. The design-system Popover handles Escape, clicks outside, focus and
 * keeping the card on screen.
 */
export function AnnotationPopup({
  annotation,
  isStale,
  anchor,
  finalFocus,
  onClose,
  onLocate,
  onMoreInPanel,
}: AnnotationPopupProps) {
  return (
    <Popover
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <PopoverContent
        anchor={anchor}
        side="top"
        sideOffset={16}
        collisionPadding={8}
        finalFocus={finalFocus}
        className="w-64 gap-2 p-3 text-xs"
      >
        <div className="flex items-start gap-2">
          <AnnotationKindSwatch kind={annotation.kind} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <PopoverTitle className="font-heading text-sm leading-snug font-semibold text-pretty">
              {annotation.title}
            </PopoverTitle>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
              <span>
                {annotationKindLabels[annotation.kind]} · by {annotation.creator.name}
              </span>
              <ReviewStatusLabel status={annotationStatus(annotation)} />
              {annotation.isBlindSpot ? (
                <span className="rounded-full border border-border px-1.5 font-medium text-foreground">
                  Blind spot
                </span>
              ) : null}
              {isStale ? (
                <span className="rounded-sm bg-(--grammar-stale-badge-background) px-1 text-(--grammar-stale-badge-foreground)">
                  {describeSourceImage(annotation)}
                </span>
              ) : null}
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label="Close note" onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <PopoverDescription className="text-pretty text-foreground">
          {annotationExcerpt(annotation.text)}
        </PopoverDescription>
        {/* The popup has no list banner above it, so it carries the label itself. */}
        {annotation.isIllustrative ? (
          <p className="font-medium text-muted-foreground">Illustrative example</p>
        ) : null}
        <div className="flex gap-1.5">
          <Button variant="outline" size="xs" onClick={onLocate}>
            <CrosshairIcon aria-hidden="true" />
            Show on map
          </Button>
          <Button variant="ghost" size="xs" onClick={onMoreInPanel}>
            <PanelRightIcon aria-hidden="true" />
            More in panel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
