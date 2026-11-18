import { LayerRow } from '@/features/layers/LayerRow'
import { type CloudSensor, describeAreaCover } from '@/features/layers/scene-format'
import type { AreaCover } from '@/features/layers/scene-manifest-schema'

interface BlindSpotsPanelProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Cloud and shadow over the study area in the image on screen; null when imagery is off. */
  imageCover: { areaCover: AreaCover; sensor: CloudSensor } | null
  /** How many notes people have flagged as blind spots. */
  flaggedNoteCount: number
}

/** The Blind spots view's switch in the Layers tab, with what each kind of blind spot covers. */
export function BlindSpotsPanel({
  isOn,
  onChange,
  imageCover,
  flaggedNoteCount,
}: BlindSpotsPanelProps) {
  const blindSpotKinds = [
    {
      term: 'Not observed',
      value: imageCover
        ? `${describeAreaCover(imageCover.areaCover, imageCover.sensor)} in this image`
        : 'Imagery is off',
    },
    { term: 'Out of range', value: 'Everything outside the study area' },
    {
      term: 'Flagged by people',
      value:
        flaggedNoteCount > 0
          ? `${flaggedNoteCount} ${flaggedNoteCount === 1 ? 'note' : 'notes'}`
          : 'None yet. Right-click or long-press the map, then "Flag a blind spot here".',
    },
  ]

  return (
    <div className="space-y-3">
      <LayerRow
        layerId="blind-spots"
        title="Blind spots view"
        description="Dims the imagery so what this map can't see comes first."
        isVisible={isOn}
        onVisibilityChange={onChange}
      />
      <dl aria-live="polite" className="space-y-1 text-xs">
        {blindSpotKinds.map(({ term, value }) => (
          <div key={term} className="flex gap-3">
            <dt className="w-28 shrink-0 text-muted-foreground">{term}</dt>
            <dd className="min-w-0 text-pretty">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
