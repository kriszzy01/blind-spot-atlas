import { PanelRightIcon, ScanIcon, XIcon } from 'lucide-react'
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
  describeSquareDatasets,
  formatCount,
  formatRecordCount,
  formatWindowDays,
  NO_RECORD_IS_NOT_ABSENCE,
  squareCompassLabel,
} from '@/features/layers/gbif-records'
import type { GbifCell, GbifManifest, GbifWindow } from '@/features/layers/gbif-records-schema'

interface RecordSquarePopupProps {
  cell: GbifCell
  window: GbifWindow
  manifest: GbifManifest
  /** The square's middle on screen; a new object repositions the card. */
  anchor: PopupAnchor
  /** Where focus returns on close (the map canvas the square was clicked on). */
  finalFocus: RefObject<HTMLElement | null>
  onClose: () => void
  /** Fits the square on screen. */
  onZoomToSquare: () => void
  /** Opens the wildlife data card in the panel. */
  onMoreInPanel: () => void
}

/**
 * The card that opens when a records square is clicked, like a station's: how many records,
 * the window, the species people recorded there (top few, "+ N more"), how many give a precise
 * location, the datasets, and the reminder that no record isn't absence. The design-system
 * Popover handles Escape, clicks outside, focus and keeping the card on screen.
 */
export function RecordSquarePopup({
  cell,
  window,
  manifest,
  anchor,
  finalFocus,
  onClose,
  onZoomToSquare,
  onMoreInPanel,
}: RecordSquarePopupProps) {
  const title = `${formatRecordCount(cell.recordCount)} in this square`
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
        sideOffset={12}
        collisionPadding={8}
        finalFocus={finalFocus}
        className="w-64 gap-2 p-3 text-xs"
      >
        <div className="flex items-start gap-2">
          <span
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 rounded-[2px]"
            style={{ backgroundColor: 'var(--gbif-record)' }}
          />
          <div className="min-w-0 flex-1">
            <PopoverTitle className="font-heading text-sm leading-snug font-semibold text-pretty">
              {title}
            </PopoverTitle>
            <p className="mt-0.5 text-pretty text-muted-foreground">
              {manifest.cellMeters}&nbsp;m square, {squareCompassLabel(manifest, cell)} of the area
              · <span className="whitespace-nowrap">{formatWindowDays(window)}</span>
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label="Close square" onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        <PopoverDescription className="font-medium text-foreground">
          Recorded here by people
        </PopoverDescription>
        <ul className="-mt-1 space-y-0.5">
          {cell.topSpecies.map(([species, count]) => (
            <li key={species} className="flex justify-between gap-2">
              <span className="min-w-0 truncate italic">{species}</span>
              <span className="tabular-nums text-muted-foreground">{formatCount(count)}</span>
            </li>
          ))}
          {cell.otherSpeciesCount > 0 ? (
            <li className="text-muted-foreground">
              + {formatCount(cell.otherSpeciesCount)} more species
            </li>
          ) : null}
          {cell.unidentifiedCount > 0 ? (
            <li className="text-muted-foreground">
              {formatRecordCount(cell.unidentifiedCount)} not identified to species
            </li>
          ) : null}
        </ul>
        <p className="text-pretty text-muted-foreground">
          {formatCount(cell.preciseRecordCount)} of {formatCount(cell.recordCount)} give a location
          within {manifest.cellMeters}&nbsp;m · {describeSquareDatasets(manifest, cell)}
        </p>
        <p className="text-pretty text-muted-foreground">{NO_RECORD_IS_NOT_ABSENCE}</p>
        {/* One row, like the note and station cards. */}
        <div className="flex gap-1.5">
          <Button variant="outline" size="xs" onClick={onZoomToSquare}>
            <ScanIcon aria-hidden="true" />
            Zoom to square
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
