import { useEffect, useId, useMemo, useRef } from 'react'
import { DataCard } from '@/features/layers/DataCard'
import { buildGbifDataCard } from '@/features/layers/gbif-data-card'
import {
  busiestSquares,
  describeGbifWindow,
  formatRecordCount,
  type GbifManifestState,
  gbifWindowFor,
  squareAt,
  squareCompassLabel,
  squareIndexOf,
} from '@/features/layers/gbif-records'
import type { GbifCell, GbifManifest } from '@/features/layers/gbif-records-schema'
import { LayerRow } from '@/features/layers/LayerRow'
import { GBIF_LAYER_ID, useLayerUiStore } from '@/features/layers/layer-ui-store'
import type { StationsImage } from '@/features/layers/openaq-stations'

/** How many of the busiest squares the data card lists: the keyboard route to the map. */
const BUSIEST_SQUARE_COUNT = 10

interface GbifControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  /** The image on the timeline: the records are those within 15 days of it. */
  image: StationsImage
  /** Opens a square's card on the map and moves the map to it. */
  onShowSquareOnMap: (squareIndex: number) => void
  /** The GBIF snapshot, loaded after the map paints. */
  manifestState: GbifManifestState
}

/**
 * The wildlife-records row: its switch, how many records fall within 15 days of the image on
 * the timeline and in how few squares, and its details. Until the snapshot has loaded (or if
 * it can't), the row says so and keeps its switch, so the layer can be turned on and fills in
 * when the data arrives; the row stays mounted, so focus on the switch isn't lost.
 */
export function GbifControls({
  isVisible,
  onVisibilityChange,
  image,
  onShowSquareOnMap,
  manifestState,
}: GbifControlsProps) {
  const manifest = manifestState.status === 'ready' ? manifestState.manifest : null
  const description = manifest
    ? // Two lines, so the tab fits a 900 px window; the card and legend say what records show.
      `${describeGbifWindow(manifest, gbifWindowFor(manifest, image.sceneId), image.acquiredAt)}.`
    : manifestState.status === 'loading'
      ? 'Loading wildlife records…'
      : 'Wildlife records could not load. Reload to try again.'
  return (
    <LayerRow
      layerId={GBIF_LAYER_ID}
      title="Wildlife records"
      sourceName="GBIF"
      description={description}
      isVisible={isVisible}
      onVisibilityChange={onVisibilityChange}
    >
      {manifest ? (
        <GbifRecordsDetails
          isVisible={isVisible}
          image={image}
          onShowSquareOnMap={onShowSquareOnMap}
          manifest={manifest}
        />
      ) : null}
    </LayerRow>
  )
}

/**
 * The row's details: the busiest squares (each opens its card on the map, the keyboard route
 * to the squares), and the data card that says why (where people looked, records arriving
 * late) and credits every dataset.
 */
function GbifRecordsDetails({
  isVisible,
  image,
  onShowSquareOnMap,
  manifest,
}: Pick<GbifControlsProps, 'isVisible' | 'image' | 'onShowSquareOnMap'> & {
  manifest: GbifManifest
}) {
  const listHeadingId = useId()
  const selectedHeadingId = useId()
  const selectedSquareIndex = useLayerUiStore((state) => state.selectedSquareIndex)
  const squareRevealRequest = useLayerUiStore((state) => state.squareRevealRequest)
  const detailsRef = useRef<HTMLDivElement>(null)

  // "More in panel" scrolls here, as for notes and stations: to the square's row if it's one of
  // the busiest, else to the top of the data card. The card renders a frame after it opens.
  useEffect(() => {
    if (!squareRevealRequest) return
    const animationFrame = requestAnimationFrame(() => {
      const details = detailsRef.current
      const target =
        details?.querySelector<HTMLElement>(
          `[data-square-index="${squareRevealRequest.squareIndex}"]`,
        ) ?? details
      const prefersReducedMotion =
        typeof globalThis.matchMedia === 'function' &&
        globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
      target?.scrollIntoView?.({
        block: 'center',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    })
    return () => cancelAnimationFrame(animationFrame)
  }, [squareRevealRequest])

  const window = gbifWindowFor(manifest, image.sceneId)
  const dataCard = useMemo(() => buildGbifDataCard(manifest, image), [manifest, image])
  const busiest = busiestSquares(window, BUSIEST_SQUARE_COUNT)
  // A selected square outside the busiest gets its own row, so "More in panel" lands on it.
  const selectedSquare =
    selectedSquareIndex === null ? null : squareAt(window, manifest, selectedSquareIndex)
  const selectedOutsideBusiest =
    selectedSquare && !busiest.some((cell) => squareIndexOf(manifest, cell) === selectedSquareIndex)
      ? selectedSquare
      : null
  const renderSquareRow = (cell: GbifCell) => {
    const squareIndex = squareIndexOf(manifest, cell)
    return (
      <SquareRow
        key={squareIndex}
        cell={cell}
        manifest={manifest}
        squareIndex={squareIndex}
        isSelected={squareIndex === selectedSquareIndex}
        isEnabled={isVisible}
        onShow={() => onShowSquareOnMap(squareIndex)}
      />
    )
  }
  return (
    <div ref={detailsRef} className="space-y-3">
      {selectedOutsideBusiest ? (
        <section aria-labelledby={selectedHeadingId}>
          <h3 id={selectedHeadingId} className="text-xs font-medium text-muted-foreground">
            Selected square
          </h3>
          <ul className="mt-1.5 text-xs">{renderSquareRow(selectedOutsideBusiest)}</ul>
        </section>
      ) : null}
      {busiest.length > 0 ? (
        <section aria-labelledby={listHeadingId}>
          <h3 id={listHeadingId} className="text-xs font-medium text-muted-foreground">
            Busiest squares
          </h3>
          <ul className="mt-1.5 divide-y divide-border text-xs">{busiest.map(renderSquareRow)}</ul>
          {isVisible ? null : (
            <p className="mt-1 text-xs text-muted-foreground">
              Switch the layer on to see a square on the map.
            </p>
          )}
        </section>
      ) : null}
      <div className={busiest.length > 0 ? 'border-t border-border pt-3' : undefined}>
        <DataCard dataCard={dataCard} />
      </div>
    </div>
  )
}

/**
 * One square in the panel: its count, where in the area it sits and its most-recorded species.
 * Pressing it opens the square's card on the map. The selected square gets a bar on the left,
 * like the selected station.
 */
function SquareRow({
  cell,
  manifest,
  squareIndex,
  isSelected,
  isEnabled,
  onShow,
}: {
  cell: GbifCell
  manifest: GbifManifest
  squareIndex: number
  isSelected: boolean
  /** The card opens on the map, so the layer has to be on. */
  isEnabled: boolean
  onShow: () => void
}) {
  const [topSpecies] = cell.topSpecies
  return (
    <li
      data-square-index={squareIndex}
      style={isSelected ? { boxShadow: 'inset 3px 0 0 var(--gbif-record)' } : undefined}
    >
      <button
        type="button"
        aria-current={isSelected ? 'true' : undefined}
        disabled={!isEnabled}
        onClick={onShow}
        className="flex w-full flex-col items-start px-1.5 py-1.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:hover:bg-transparent"
      >
        <span className="font-medium">
          {formatRecordCount(cell.recordCount)}, {squareCompassLabel(manifest, cell)} of the area
        </span>
        {topSpecies ? (
          <span className="text-muted-foreground">
            Most recorded: <span className="italic">{topSpecies[0]}</span>
          </span>
        ) : null}
      </button>
    </li>
  )
}
