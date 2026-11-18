import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group'
import { useId } from 'react'
import type { ImagerySource } from '@/features/layers/scene-manifest'
import { LANDSAT_PIXEL_METERS, SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'

const IMAGERY_OPTIONS: ReadonlyArray<{
  value: ImagerySource
  sensorName: string
  pixelMeters: number
}> = [
  { value: 'sentinel2', sensorName: 'Sentinel-2', pixelMeters: SENTINEL2_PIXEL_METERS },
  { value: 'landsat', sensorName: 'Landsat', pixelMeters: LANDSAT_PIXEL_METERS },
]

interface ImagerySourceControlProps {
  value: ImagerySource
  onValueChange: (imagerySource: ImagerySource) => void
  /** False when the current scene has no Landsat partner close enough in time. */
  isLandsatAvailable: boolean
}

/**
 * Two-option control for the imagery sensor. One is always on, so the 10 m and 30 m images
 * are compared by flipping over the same spot, never stacked on top of each other.
 */
export function ImagerySourceControl({
  value,
  onValueChange,
  isLandsatAvailable,
}: ImagerySourceControlProps) {
  const labelId = useId()
  const unavailableNoteId = useId()

  return (
    <div>
      <p id={labelId} className="sr-only">
        Imagery sensor
      </p>
      <RadioGroupPrimitive
        aria-labelledby={labelId}
        aria-describedby={isLandsatAvailable ? undefined : unavailableNoteId}
        value={value}
        onValueChange={(selectedValue) => {
          if (selectedValue === 'sentinel2' || selectedValue === 'landsat') {
            onValueChange(selectedValue)
          }
        }}
        className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1"
      >
        {IMAGERY_OPTIONS.map((option) => (
          <RadioPrimitive.Root
            key={option.value}
            value={option.value}
            disabled={option.value === 'landsat' && !isLandsatAvailable}
            aria-label={`${option.sensorName}, ${option.pixelMeters} m pixels`}
            // Unselected text stays full contrast on the muted track; the selected option is
            // marked by its raised background, shadow and weight, not by text colour alone.
            // On narrow panels the size wraps below the name as a whole, never mid-word.
            className="flex flex-wrap items-baseline justify-center gap-x-1.5 rounded-md px-2 py-1.5 text-sm text-foreground outline-none transition-colors hover:bg-background/60 focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-background data-checked:font-medium data-checked:shadow-sm data-disabled:cursor-not-allowed data-disabled:opacity-50"
          >
            <span className="whitespace-nowrap">{option.sensorName}</span>
            <span className="text-xs whitespace-nowrap tabular-nums">· {option.pixelMeters} m</span>
          </RadioPrimitive.Root>
        ))}
      </RadioGroupPrimitive>
      {isLandsatAvailable ? null : (
        <p id={unavailableNoteId} className="mt-1.5 text-xs text-muted-foreground">
          No Landsat image within a month of this scene, so there is nothing to compare.
        </p>
      )}
    </div>
  )
}
