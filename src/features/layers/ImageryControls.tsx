import { InfoIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { Switch } from '@/design-system/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/ui/tooltip'
import { DataCard } from '@/features/layers/DataCard'
import { LayerGroup } from '@/features/layers/LayerGroup'
import { buildLandsatDataCard } from '@/features/layers/landsat-data-card'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { NowViewing } from '@/features/layers/NowViewing'
import { SceneTimeline } from '@/features/layers/SceneTimeline'
import { describeAreaCover, formatPlatform, formatTimeGap } from '@/features/layers/scene-format'
import { type ImagerySource, sceneManifest } from '@/features/layers/scene-manifest'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'
import { buildSentinel2DataCard } from '@/features/layers/sentinel2-data-card'
import { GrammarSwatch } from '@/features/uncertainty/GrammarSwatch'

/** Disclosure id in layer-ui-store for the active sensor's data card. */
const DATA_CARD_DISCLOSURE_ID = 'imagery'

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
  /** The sensor switch, shown with the data-card button beside it. */
  children?: ReactNode
}

/**
 * The imagery part of the Layers tab, in three calm sections: Now viewing (what the map
 * shows and why), Sensor (the switch and its data card) and Scenes (the timeline).
 * Everything describes the sensor on the map, so the panel never describes another image.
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
  const switchLabelId = useId()
  const dataCardId = useId()
  const landsatPartner = findLandsatPartner(activeScene.sceneId)
  // The ‹ › buttons step through scenes in date order, like the timeline's arrow keys.
  const scenesInDateOrder = [...sceneManifest.sentinel2Scenes].sort(
    (first, second) => Date.parse(first.acquiredAt) - Date.parse(second.acquiredAt),
  )
  const activeSceneIndex = scenesInDateOrder.findIndex(
    (scene) => scene.sceneId === activeScene.sceneId,
  )
  const isLandsatOnMap = activeImagery === 'landsat' && landsatPartner !== null
  const sensorName = isLandsatOnMap ? 'Landsat' : 'Sentinel-2'
  // The pairing's gap is Landsat relative to Sentinel-2; seen from Landsat it flips.
  const pairedPassLine = !landsatPartner
    ? null
    : isLandsatOnMap
      ? `${formatPlatform(activeScene.platform)} pass: ${formatTimeGap(-landsatPartner.pairing.gapDays)} · ${describeAreaCover(activeScene.areaCover, 'sentinel2')}`
      : `${formatPlatform(landsatPartner.scene.platform)} pass: ${formatTimeGap(landsatPartner.pairing.gapDays)} · ${describeAreaCover(landsatPartner.scene.areaCover, 'landsat')}`
  const isDataCardOpen = useLayerUiStore(
    (state) => state.openLayerDetails[DATA_CARD_DISCLOSURE_ID] ?? false,
  )
  const toggleLayerDetails = useLayerUiStore((state) => state.toggleLayerDetails)

  return (
    <>
      <LayerGroup
        title="Now viewing"
        action={
          <span className="flex items-center gap-2">
            <span id={switchLabelId} className="text-xs text-muted-foreground">
              Imagery
            </span>
            <Switch
              aria-labelledby={switchLabelId}
              checked={isVisible}
              onCheckedChange={onVisibilityChange}
            />
          </span>
        }
      >
        <NowViewing
          scene={activeScene}
          landsatPartner={landsatPartner}
          isLandsatOnMap={isLandsatOnMap}
          isImageryVisible={isVisible}
          previousScene={scenesInDateOrder[activeSceneIndex - 1] ?? null}
          nextScene={scenesInDateOrder[activeSceneIndex + 1] ?? null}
          onSceneChange={onSceneChange}
        />
      </LayerGroup>

      <LayerGroup title="Sensor">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">{children}</div>
          {/* The tooltip is a hint; the accessible name and aria-expanded carry the meaning. */}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  // As tall as the sensor switch beside it.
                  size="icon-lg"
                  aria-expanded={isDataCardOpen}
                  aria-controls={dataCardId}
                  aria-label={`${sensorName} data card`}
                  onClick={() => toggleLayerDetails(DATA_CARD_DISCLOSURE_ID)}
                  className="aria-expanded:bg-muted"
                />
              }
            >
              <InfoIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="top">
              {isDataCardOpen ? 'Hide data card' : 'Show data card'}
            </TooltipContent>
          </Tooltip>
        </div>
        {/* The paired pass, where you'd switch to it: what the other sensor will show. With no
            partner, the switch's own "No Landsat image…" note says so instead. */}
        {pairedPassLine ? (
          <p className="text-xs text-pretty text-muted-foreground tabular-nums">{pairedPassLine}</p>
        ) : null}
        {isDataCardOpen ? (
          <div id={dataCardId} className="rounded-lg border border-border bg-muted/40 p-3">
            <DataCard
              dataCard={
                isLandsatOnMap && landsatPartner
                  ? buildLandsatDataCard(landsatPartner)
                  : buildSentinel2DataCard(activeScene)
              }
            />
          </div>
        ) : null}

        {/* Always mounted, so screen readers hear the note when it appears. */}
        <div aria-live="polite" className="empty:hidden">
          {pastFinestDetail ? (
            <p className="flex gap-1.5 text-xs text-pretty text-muted-foreground">
              <GrammarSwatch kind="enlarged-pixels" className="mt-px" />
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
      </LayerGroup>

      <LayerGroup
        title="Scenes"
        // The 12-month window is on the timeline's own axis, so the heading stays one line.
        detail={`${sceneManifest.sentinel2Scenes.length} of ${sceneManifest.scenesCoveringArea} passes`}
        action={
          // Wraps under the heading as a whole on narrow panels, never mid-phrase.
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            Pick one to compare
          </span>
        }
      >
        <SceneTimeline
          activeSceneId={activeScene.sceneId}
          activeImagery={activeImagery}
          onSceneChange={onSceneChange}
        />
      </LayerGroup>
    </>
  )
}
