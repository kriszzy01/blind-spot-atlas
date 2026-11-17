import { ChevronRightIcon, InfoIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { RadioGroup } from '@/design-system/components/ui/radio-group'
import { DataCard } from '@/features/layers/DataCard'
import { LayerRow } from '@/features/layers/LayerRow'
import { buildLandsatDataCard } from '@/features/layers/landsat-data-card'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { SceneCard } from '@/features/layers/SceneCard'
import { type ImagerySource, sceneManifest } from '@/features/layers/scene-manifest'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'
import { LANDSAT_PIXEL_METERS, SENTINEL2_PIXEL_METERS } from '@/features/layers/sensor-resolution'
import { buildSentinel2DataCard } from '@/features/layers/sentinel2-data-card'
import { cn } from '@/lib/utils'

const MONTHS_PER_YEAR = 12
/** Disclosure id in layer-ui-store for the "how these were picked" note. */
const CURATION_NOTE_ID = 'scene-curation-note'

interface ImageryControlsProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  activeScene: Sentinel2Scene
  /** Which half of each Sentinel-2 + Landsat pair the map is showing. */
  activeImagery: ImagerySource
  onSceneChange: (sceneId: string) => void
  /** Shown as an alert when the imagery (or what it needs, like a token) failed to load. */
  loadFailureMessage: string | null
  /** The active sensor, when its pixels are visibly enlarged (see sensor-resolution.ts). */
  pastFinestDetail: { sensorName: string; pixelMeters: number } | null
  /** Controls shown at the top of the imagery section, e.g. the sensor switch. */
  children?: ReactNode
}

/**
 * The imagery layer as a standard row whose title, source badge, description and data card
 * all describe the sensor on screen (Sentinel-2 or its Landsat partner), so the panel never
 * describes a different image from the map. The scene picker sits below the row.
 */
export function ImageryControls({
  isVisible,
  onVisibilityChange,
  activeScene,
  activeImagery,
  onSceneChange,
  loadFailureMessage,
  pastFinestDetail,
  children,
}: ImageryControlsProps) {
  const sceneHeadingId = useId()
  const sceneNoteId = useId()
  const { sentinel2Scenes, scenesCoveringArea, medianAreaCloudPercent, mgrsTile } = sceneManifest
  const tileName = mgrsTile.replace(/^MGRS-/, 'T')
  const landsatPartner = findLandsatPartner(activeScene.sceneId)
  const isLandsatOnScreen = activeImagery === 'landsat' && landsatPartner !== null
  const isCurationNoteOpen = useLayerUiStore(
    (state) => state.openLayerDetails[CURATION_NOTE_ID] ?? false,
  )
  const toggleLayerDetails = useLayerUiStore((state) => state.toggleLayerDetails)

  return (
    <>
      <LayerRow
        layerId="imagery"
        title={isLandsatOnScreen ? 'Landsat true colour' : 'Sentinel-2 true colour'}
        description={
          isLandsatOnScreen && landsatPartner
            ? `Finest detail: ${LANDSAT_PIXEL_METERS} m · path ${landsatPartner.scene.wrsPath}, row ${landsatPartner.scene.wrsRow}`
            : `Finest detail: ${SENTINEL2_PIXEL_METERS} m · tile ${tileName}`
        }
        sourceName={isLandsatOnScreen ? 'USGS' : 'Copernicus'}
        isVisible={isVisible}
        onVisibilityChange={onVisibilityChange}
      >
        <DataCard
          dataCard={
            isLandsatOnScreen && landsatPartner
              ? buildLandsatDataCard(landsatPartner)
              : buildSentinel2DataCard(activeScene)
          }
        />
      </LayerRow>

      {isVisible ? (
        <div className="space-y-4 border-t border-border pt-3">
          {children}

          {/* Always mounted, so screen readers hear the note when it appears. */}
          <div aria-live="polite">
            {pastFinestDetail ? (
              // A quiet line, not a boxed callout: it's a note about the view, not a control.
              <p className="flex gap-1.5 text-xs text-pretty text-muted-foreground">
                <InfoIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                You're past {pastFinestDetail.sensorName}'s finest detail. Zooming in only enlarges
                its {pastFinestDetail.pixelMeters} m pixels.
              </p>
            ) : null}
          </div>

          {loadFailureMessage ? (
            <p role="alert" className="text-sm text-destructive">
              {loadFailureMessage}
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
                <SceneCard
                  key={scene.sceneId}
                  scene={scene}
                  landsatPartner={findLandsatPartner(scene.sceneId)}
                  activeImagery={activeImagery}
                />
              ))}
            </RadioGroup>
            {/* How the scenes were curated: one click away, closed by default. Still the
                radio group's description, so screen readers hear it either way. */}
            <Button
              variant="ghost"
              size="xs"
              aria-expanded={isCurationNoteOpen}
              aria-controls={sceneNoteId}
              onClick={() => toggleLayerDetails(CURATION_NOTE_ID)}
              className="mt-2 -ml-2 text-muted-foreground"
            >
              <ChevronRightIcon
                aria-hidden="true"
                className={cn(
                  'transition-transform motion-reduce:transition-none',
                  isCurationNoteOpen && 'rotate-90',
                )}
              />
              How these {sentinel2Scenes.length} of {scenesCoveringArea} passes were picked
            </Button>
            <p
              id={sceneNoteId}
              hidden={!isCurationNoteOpen}
              className="mt-1 text-xs text-pretty text-muted-foreground"
            >
              We picked {sentinel2Scenes.length} of {scenesCoveringArea} Sentinel-2 passes from the
              last {MONTHS_PER_YEAR} months, each paired with the nearest Landsat pass; the reason
              is on each card. Cloud % is measured over this area from each scene&apos;s own quality
              band. Over an area this small, cloud is close to all or nothing: the median pass had{' '}
              {Math.round(medianAreaCloudPercent)}% cloud here.
            </p>
          </div>
        </div>
      ) : null}
    </>
  )
}
