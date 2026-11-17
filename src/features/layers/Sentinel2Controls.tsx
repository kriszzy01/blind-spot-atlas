import { InfoIcon } from 'lucide-react'
import { useId } from 'react'
import { RadioGroup } from '@/design-system/components/ui/radio-group'
import { DataCard } from '@/features/layers/DataCard'
import { LayerRow } from '@/features/layers/LayerRow'
import { SceneCard } from '@/features/layers/SceneCard'
import { sceneManifest } from '@/features/layers/scene-manifest'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'
import { SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { buildSentinel2DataCard } from '@/features/layers/sentinel2-data-card'

const MONTHS_PER_YEAR = 12

interface Sentinel2ControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  activeScene: Sentinel2Scene
  onSceneChange: (sceneId: string) => void
  hasLoadFailed: boolean
  /** Sentinel-2 pixels are visibly enlarged at the current zoom (see sensor-resolution.ts). */
  isPastFinestDetail: boolean
}

/**
 * Sentinel-2 as a standard layer row (name, source badge, switch, expandable data card).
 * The scene picker — the layer's own curation, shown as curation — sits below the row.
 */
export function Sentinel2Controls({
  isVisible,
  onVisibilityChange,
  activeScene,
  onSceneChange,
  hasLoadFailed,
  isPastFinestDetail,
}: Sentinel2ControlsProps) {
  const sceneHeadingId = useId()
  const sceneNoteId = useId()
  const { sentinel2Scenes, scenesCoveringArea, medianTileCloudCoverPercent, mgrsTile } =
    sceneManifest
  const tileName = mgrsTile.replace(/^MGRS-/, 'T')

  return (
    <>
      <LayerRow
        layerId="sentinel-2"
        title="Sentinel-2 true colour"
        description={`Finest detail: ${SENTINEL2_PIXEL_METERS} m · tile ${tileName}`}
        sourceName="Copernicus"
        isVisible={isVisible}
        onVisibilityChange={onVisibilityChange}
      >
        <DataCard dataCard={buildSentinel2DataCard(activeScene)} />
      </LayerRow>

      {isVisible ? (
        <div className="space-y-4 border-t border-border pt-3">
          {/* Always mounted, so screen readers hear the note when it appears. */}
          <div aria-live="polite">
            {isPastFinestDetail ? (
              <p className="flex gap-2 rounded-md border border-border bg-muted px-3 py-2 text-xs text-pretty text-foreground">
                <InfoIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                You're past Sentinel-2's finest detail. Zooming in only enlarges its{' '}
                {SENTINEL2_PIXEL_METERS} m pixels.
              </p>
            ) : null}
          </div>

          {hasLoadFailed ? (
            <p role="alert" className="text-sm text-destructive">
              Sentinel-2 could not fully load. Reload the page to try again.
            </p>
          ) : null}

          <div>
            <h3
              id={sceneHeadingId}
              className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              Scene
            </h3>
            <RadioGroup
              aria-labelledby={sceneHeadingId}
              aria-describedby={sceneNoteId}
              value={activeScene.sceneId}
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
              last {MONTHS_PER_YEAR} months; the reason is on each card. Cloud % covers the whole
              ~110 km tile, not just this area. Median: {Math.round(medianTileCloudCoverPercent)}%.
            </p>
          </div>
        </div>
      ) : null}
    </>
  )
}
