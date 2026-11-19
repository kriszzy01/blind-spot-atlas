import { Tooltip, TooltipContent } from '@/design-system/components/ui/tooltip'
import type { PopupAnchor } from '@/features/annotations/AnnotationPopup'
import { formatRecordCount, formatWindowDays } from '@/features/layers/gbif-records'
import type { GbifCell, GbifManifest, GbifWindow } from '@/features/layers/gbif-records-schema'

interface RecordSquareTooltipProps {
  cell: GbifCell
  window: GbifWindow
  manifest: GbifManifest
  /** The square's middle on screen. */
  anchor: PopupAnchor
}

/**
 * The label shown while a records square is hovered: how many records and the window, then
 * the most-recorded species. Pointer only: the busiest-squares list in the data card is the
 * keyboard and screen-reader route.
 */
export function RecordSquareTooltip({ cell, window, manifest, anchor }: RecordSquareTooltipProps) {
  const [topSpecies] = cell.topSpecies
  return (
    <Tooltip open>
      <TooltipContent
        aria-hidden="true"
        anchor={anchor}
        side="top"
        sideOffset={10}
        collisionPadding={8}
      >
        <span className="flex max-w-64 min-w-0 flex-col">
          <span className="font-medium">
            {formatRecordCount(cell.recordCount)} in this {manifest.cellMeters}&nbsp;m square
          </span>
          <span className="opacity-75">{formatWindowDays(window)}</span>
          {topSpecies ? (
            <span className="truncate opacity-75">
              Most recorded: <span className="italic">{topSpecies[0]}</span>
            </span>
          ) : null}
        </span>
      </TooltipContent>
    </Tooltip>
  )
}
