import { CircleDashedIcon, PanelRightIcon, XIcon } from 'lucide-react'
import type { RefObject } from 'react'
import { Button } from '@/design-system/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from '@/design-system/components/ui/popover'
import type { PopupAnchor } from '@/features/annotations/AnnotationPopup'
import {
  formatStationDistance,
  stationDisplayName,
  stationKindLabel,
} from '@/features/layers/openaq-stations'
import type { AirQualityStation } from '@/features/layers/openaq-stations-schema'
import { StationSwatch } from '@/features/layers/StationSwatch'
import { formatSceneDate } from '@/features/layers/scene-format'

interface StationPopupProps {
  station: AirQualityStation
  /** The diamond's position on screen; a new object repositions the card. */
  anchor: PopupAnchor
  /** Where focus returns on close (the map canvas the diamond was clicked on). */
  finalFocus: RefObject<HTMLElement | null>
  onClose: () => void
  /** Fits the station's assumed-reach ring on screen. */
  onZoomToReach: () => void
  /** Opens the air-quality data card in the panel at this station's row. */
  onMoreInPanel: () => void
}

/**
 * The card that opens when a station's diamond is clicked, like a note's: name, kind and
 * distance, what it measures and its last reading, with explicit next steps. The design-system
 * Popover handles Escape, clicks outside, focus and keeping the card on screen.
 */
export function StationPopup({
  station,
  anchor,
  finalFocus,
  onClose,
  onZoomToReach,
  onMoreInPanel,
}: StationPopupProps) {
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
          <span className="mt-0.5">
            <StationSwatch isMonitor={station.isReferenceMonitor} />
          </span>
          <div className="min-w-0 flex-1">
            <PopoverTitle className="font-heading text-sm leading-snug font-semibold text-pretty">
              {stationDisplayName(station)}
            </PopoverTitle>
            <p className="mt-0.5 text-muted-foreground">
              {stationKindLabel(station)} · {formatStationDistance(station)}
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label="Close station" onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <PopoverDescription className="text-pretty text-foreground">
          Measures {station.parameters.map((parameter) => parameter.displayName).join(', ')} ·{' '}
          <span className="whitespace-nowrap">
            last reading {formatSceneDate(station.lastMeasuredAt)}
          </span>
        </PopoverDescription>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="outline" size="xs" onClick={onZoomToReach}>
            <CircleDashedIcon aria-hidden="true" />
            Zoom to reach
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
