import { useId } from 'react'
import { RadioGroup } from '@/design-system/components/ui/radio-group'
import { Switch } from '@/design-system/components/ui/switch'
import { SceneCard } from '@/features/layers/SceneCard'
import { sceneManifest } from '@/features/layers/scene-manifest'

const MONTHS_PER_YEAR = 12

interface Sentinel2ControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  activeSceneId: string
  onSceneChange: (sceneId: string) => void
  hasLoadFailed: boolean
}

/** Side-panel controls for the Sentinel-2 layer: an on/off switch and the scene picker. */
export function Sentinel2Controls({
  isVisible,
  onVisibilityChange,
  activeSceneId,
  onSceneChange,
  hasLoadFailed,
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
            10 m pixels · tile {tileName}
          </p>
        </div>
        <Switch
          aria-labelledby={switchLabelId}
          aria-describedby={switchDescriptionId}
          checked={isVisible}
          onCheckedChange={onVisibilityChange}
        />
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
