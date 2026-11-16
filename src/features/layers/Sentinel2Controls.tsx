import { InfoIcon } from 'lucide-react'
import { useId } from 'react'
import { RadioGroup } from '@/design-system/components/ui/radio-group'
import { Switch } from '@/design-system/components/ui/switch'
import { SceneCard } from '@/features/layers/SceneCard'
import { sceneManifest } from '@/features/layers/scene-manifest'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'

const MONTHS_PER_YEAR = 12

interface Sentinel2ControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  activeSceneId: string
  onSceneChange: (sceneId: string) => void
  hasLoadFailed: boolean
  /** Sentinel-2 pixels are visibly enlarged at the current zoom (see sensor-resolution.ts). */
  isPastFinestDetail: boolean
}

/** Side-panel controls for the Sentinel-2 layer: an on/off switch and the scene picker. */
export function Sentinel2Controls({
  isVisible,
  onVisibilityChange,
  activeSceneId,
  onSceneChange,
  hasLoadFailed,
  isPastFinestDetail,
}: Sentinel2ControlsProps) {
  const switchLabelId = useId()
  const switchDescriptionId = useId()
  const sceneHeadingId = useId()
  const sceneNoteId = useId()
  const { sentinel2Scenes, scenesCoveringArea, medianTileCloudCoverPercent, mgrsTile } =
    sceneManifest
  const tileName = mgrsTile.replace(/^MGRS-/, 'T')

  return (
    <section aria-label="Sentinel-2" className="border-t border-border pt-3">
      <div className="flex items-center justify-between gap-4 py-1">
        <div>
          <p id={switchLabelId} className="text-sm font-medium">
            Sentinel-2 true colour
          </p>
          <p id={switchDescriptionId} className="text-xs text-muted-foreground">
            Finest detail: {SENTINEL2_PIXEL_METERS} m · tile {tileName}
          </p>
        </div>
        <Switch
          aria-labelledby={switchLabelId}
          aria-describedby={switchDescriptionId}
          checked={isVisible}
          onCheckedChange={onVisibilityChange}
        />
      </div>

      {/* Always mounted, so screen readers hear the note when it appears. */}
      <div aria-live="polite">
        {isVisible && isPastFinestDetail ? (
          <p className="mt-2 flex gap-2 rounded-md border border-border bg-muted px-3 py-2 text-xs text-pretty text-foreground">
            <InfoIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            You're past Sentinel-2's finest detail. Zooming in only enlarges its{' '}
            {SENTINEL2_PIXEL_METERS} m pixels.
          </p>
        ) : null}
      </div>

      {hasLoadFailed ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Sentinel-2 could not fully load. Reload the page to try again.
        </p>
      ) : null}

      {isVisible ? (
        <>
          <h2
            id={sceneHeadingId}
            className="mt-4 mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Scene
          </h2>
          <RadioGroup
            aria-labelledby={sceneHeadingId}
            aria-describedby={sceneNoteId}
            value={activeSceneId}
            onValueChange={(selectedSceneId) => {
              if (typeof selectedSceneId === 'string') {
                onSceneChange(selectedSceneId)
              }
            }}
          >
            {sentinel2Scenes.map((scene) => (
              <SceneCard key={scene.sceneId} scene={scene} />
            ))}
          </RadioGroup>
          <p id={sceneNoteId} className="mt-3 text-xs text-pretty text-muted-foreground">
            We picked {sentinel2Scenes.length} of {scenesCoveringArea} satellite passes from the
            last {MONTHS_PER_YEAR} months; the reason is on each card. Cloud % covers the whole ~110
            km tile, not just this area. Median: {Math.round(medianTileCloudCoverPercent)}%.
          </p>
        </>
      ) : null}
    </section>
  )
}
