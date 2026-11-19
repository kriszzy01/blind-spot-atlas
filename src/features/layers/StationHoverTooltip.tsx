import { Tooltip, TooltipContent } from '@/design-system/components/ui/tooltip'
import type { PopupAnchor } from '@/features/annotations/AnnotationPopup'
import { stationDisplayName, stationKindLabel } from '@/features/layers/openaq-stations'
import type { AirQualityStation } from '@/features/layers/openaq-stations-schema'
import { formatSceneDate } from '@/features/layers/scene-format'

interface StationHoverTooltipProps {
  station: AirQualityStation
  /** The hovered diamond's position on screen. */
  anchor: PopupAnchor
}

/**
 * The label shown while a station's diamond is hovered (or tapped): its name, then its kind,
 * what it measures and its last reading, like the note tooltips. Pointer and touch only: the
 * station list in the data card is the keyboard and screen-reader route to the same text.
 */
export function StationHoverTooltip({ station, anchor }: StationHoverTooltipProps) {
  const details = [
    stationKindLabel(station),
    station.parameters.map((parameter) => parameter.displayName).join(', '),
  ]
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
          <span className="text-pretty opacity-75">
            {details.join(' · ')} ·{' '}
            {/* Kept whole: a date split across lines reads as two facts. */}
            <span className="whitespace-nowrap">
              last reading {formatSceneDate(station.lastMeasuredAt)}
            </span>
          </span>
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
