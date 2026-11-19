import { Tooltip, TooltipContent } from '@/design-system/components/ui/tooltip'
import type { PopupAnchor } from '@/features/annotations/AnnotationPopup'
import {
  describeStationReading,
  SENSOR_PRECISION_NOTE,
  type StationsImage,
  stationDisplayName,
  stationKindLabel,
  stationReadingOn,
} from '@/features/layers/openaq-stations'
import type { AirQualityStation } from '@/features/layers/openaq-stations-schema'

interface StationHoverTooltipProps {
  station: AirQualityStation
  /** The image the stations describe, for the reading on its date. */
  image: StationsImage
  /** The hovered diamond's position on screen. */
  anchor: PopupAnchor
}

/**
 * The label shown while a station's diamond is hovered: its name, its kind, then what it did
 * around the image on the timeline (its PM2.5 for the hour nearest the pass, or that it was
 * silent that day), like the note tooltips. Pointer only: the station list in the data card is
 * the keyboard and screen-reader route to the same text.
 */
export function StationHoverTooltip({ station, image, anchor }: StationHoverTooltipProps) {
  const kind = station.isReferenceMonitor
    ? stationKindLabel(station)
    : `${stationKindLabel(station)}, ${SENSOR_PRECISION_NOTE}`
  return (
    <Tooltip open>
      <TooltipContent
        aria-hidden="true"
        anchor={anchor}
        side="top"
        sideOffset={14}
        collisionPadding={8}
      >
        <span className="flex max-w-64 min-w-0 flex-col">
          <span className="truncate font-medium">{stationDisplayName(station)}</span>
          <span className="opacity-75">{kind}</span>
          <span className="text-pretty opacity-75">
            {describeStationReading(stationReadingOn(station, image.sceneId), image.acquiredAt)}
          </span>
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
