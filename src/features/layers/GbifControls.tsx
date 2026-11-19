import { useMemo } from 'react'
import { DataCard } from '@/features/layers/DataCard'
import { buildGbifDataCard } from '@/features/layers/gbif-data-card'
import { describeGbifWindow, gbifManifest, gbifWindowFor } from '@/features/layers/gbif-records'
import type { GbifManifest } from '@/features/layers/gbif-records-schema'
import { LayerRow } from '@/features/layers/LayerRow'
import type { StationsImage } from '@/features/layers/openaq-stations'

/** The wildlife-records row's id, also its data-card disclosure key. */
export const GBIF_LAYER_ID = 'gbif'

interface GbifControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  /** The image on the timeline: the records are those within 15 days of it. */
  image: StationsImage
  manifest?: GbifManifest
}

/**
 * The wildlife-records row: its switch, how many records fall within 15 days of the image on
 * the timeline and in how few squares, and the data card that says why (where people looked,
 * records arriving late) and credits every dataset.
 */
export function GbifControls({
  isVisible,
  onVisibilityChange,
  image,
  manifest = gbifManifest,
}: GbifControlsProps) {
  const window = gbifWindowFor(manifest, image.sceneId)
  const dataCard = useMemo(() => buildGbifDataCard(manifest, image), [manifest, image])
  return (
    <LayerRow
      layerId={GBIF_LAYER_ID}
      title="Wildlife records"
      sourceName="GBIF"
      description={`${describeGbifWindow(manifest, window, image.acquiredAt)}. They show where people looked.`}
      isVisible={isVisible}
      onVisibilityChange={onVisibilityChange}
    >
      <DataCard dataCard={dataCard} />
    </LayerRow>
  )
}
