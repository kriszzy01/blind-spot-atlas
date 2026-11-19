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
  describeStationReading,
  formatStationDistance,
  SENSOR_PRECISION_NOTE,
  type StationsImage,
  stationDisplayName,
  stationKindLabel,
  stationReadingOn,
} from '@/features/layers/openaq-stations'
import type { AirQualityStation } from '@/features/layers/openaq-stations-schema'
import { StationSwatch } from '@/features/layers/StationSwatch'

interface StationPopupProps {
  station: AirQualityStation
  /** The image the stations describe, for the reading on its date. */
  image: StationsImage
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
 * distance, what it did around the image on the timeline (its PM2.5 for the hour nearest the
 * pass, or that it was silent), and what it measures, with explicit next steps. The
 * design-system Popover handles Escape, clicks outside, focus and keeping the card on screen.
 */
export function StationPopup({
  station,
  image,
  anchor,
  finalFocus,
  onClose,
  onZoomToReach,
  onMoreInPanel,
}: StationPopupProps) {
  const reading = stationReadingOn(station, image.sceneId)
  const hasReach = reading.status === 'reported' || reading.status === 'not-measured'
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
            <StationSwatch isMonitor={station.isReferenceMonitor} isSilent={!hasReach} />
          </span>
          <div className="min-w-0 flex-1">
            <PopoverTitle className="font-heading text-sm leading-snug font-semibold text-pretty">
              {stationDisplayName(station)}
            </PopoverTitle>
            <p className="mt-0.5 text-pretty text-muted-foreground">
              {station.isReferenceMonitor
                ? stationKindLabel(station)
                : `${stationKindLabel(station)}, ${SENSOR_PRECISION_NOTE}`}{' '}
              · {formatStationDistance(station)}
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label="Close station" onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <PopoverDescription className="text-pretty text-foreground">
          {describeStationReading(reading, image.acquiredAt)}
        </PopoverDescription>
        <p className="-mt-1 text-pretty text-muted-foreground">
          Measures {station.parameters.map((parameter) => parameter.displayName).join(', ')}
        </p>
        {/* One row, like the note card. */}
        <div className="flex gap-1.5">
          {/* A silent station has no ring that day, so there's no reach to zoom to. */}
          {hasReach ? (
            <Button variant="outline" size="xs" onClick={onZoomToReach}>
              <CircleDashedIcon aria-hidden="true" />
              Zoom to reach
            </Button>
          ) : null}
          <Button variant="ghost" size="xs" onClick={onMoreInPanel}>
            <PanelRightIcon aria-hidden="true" />
            More in panel
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
