import { LayerRow } from '@/features/layers/LayerRow'
import { type CloudSensor, splitCloudCover } from '@/features/layers/scene-format'
import type { AreaCover } from '@/features/layers/scene-manifest-schema'
import { GrammarSwatch, type GrammarSwatchKind } from '@/features/uncertainty/GrammarSwatch'

interface BlindSpotsPanelProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Cloud and shadow over the study area in the image on screen; null when imagery is off. */
  imageCover: { areaCover: AreaCover; sensor: CloudSensor } | null
  /** How many notes people have flagged as blind spots. */
  flaggedNoteCount: number
}

interface BlindSpotKind {
  /** The map's look for it; null for flagged notes, which keep their own kind's marker. */
  swatch: GrammarSwatchKind | null
  name: string
  figure: string
}

/** "11% cloud · 37% shadow", or "0%" when the band saw nothing: a row never disappears. */
function describeNotObserved(certainCloudPercent: number, shadowPercent: number): string {
  if (certainCloudPercent === 0 && shadowPercent === 0) return '0% in this image'
  return `${certainCloudPercent}% cloud · ${shadowPercent}% shadow in this image`
}

/**
 * The Blind spots view's switch, then every kind of blind spot with the map's own look for it
 * and what it covers now. This is the only key to the gap patterns, so the two can't disagree.
 */
export function BlindSpotsPanel({
  isOn,
  onChange,
  imageCover,
  flaggedNoteCount,
}: BlindSpotsPanelProps) {
  const cloud = imageCover ? splitCloudCover(imageCover.areaCover, imageCover.sensor) : null
  const shadowPercent = imageCover ? Math.round(imageCover.areaCover.shadowPercent) : 0
  const blindSpotKinds: BlindSpotKind[] = [
    {
      swatch: 'not-observed',
      name: 'Not observed',
      figure: cloud ? describeNotObserved(cloud.certainPercent, shadowPercent) : 'Imagery is off',
    },
    {
      swatch: 'possibly-cloud',
      name: 'Possibly cloud',
      figure: cloud
        ? `${cloud.possiblePercent}% in this image. The quality band itself is unsure.`
        : 'Imagery is off',
    },
    {
      swatch: 'out-of-range',
      name: 'Out of range',
      figure: 'Everything outside the study area (the dashed line)',
    },
    {
      swatch: null,
      name: 'Flagged by people',
      figure:
        flaggedNoteCount > 0
          ? `${flaggedNoteCount} ${flaggedNoteCount === 1 ? 'note' : 'notes'}`
          : 'No places flagged yet. Right-click or long-press the map, then "Flag a blind spot here".',
    },
  ]

  return (
    <div className="space-y-4">
      <LayerRow
        layerId="blind-spots"
        title="Blind spots view"
        description="Dims the imagery so what this map can't see comes first."
        isVisible={isOn}
        onVisibilityChange={onChange}
      />
      <dl aria-live="polite" className="space-y-2.5 text-sm">
        {blindSpotKinds.map(({ swatch, name, figure }) => (
          <div key={name} className="grid grid-cols-[1rem_8.5rem_1fr] items-start gap-x-2.5">
            {swatch ? (
              <GrammarSwatch kind={swatch} className="mt-1" />
            ) : (
              // Flagged notes keep their kind's marker; this ring only stands for "a note".
              <span
                aria-hidden="true"
                className="mt-0.5 size-4 rounded-full border-[1.5px] border-muted-foreground bg-background"
              />
            )}
            <dt>{name}</dt>
            <dd className="text-pretty text-muted-foreground tabular-nums">{figure}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
