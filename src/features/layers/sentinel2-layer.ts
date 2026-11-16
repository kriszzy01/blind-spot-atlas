import type { Layer } from '@deck.gl/core'
import { useEffect, useMemo, useReducer, useRef } from 'react'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'

interface Sentinel2LayerCallbacks {
  /** Every tile in the current view has loaded. */
  onViewportLoad: () => void
  /** A tile failed to load or decode. */
  onTileError: () => void
}

/** Lazily loads deck.gl-geotiff and builds a layer that streams a scene's true-colour COG. */
export async function createSentinel2TrueColorLayer(
  scene: Sentinel2Scene,
  buildNumber: number,
  callbacks: Sentinel2LayerCallbacks,
): Promise<Layer> {
  const { COGLayer } = await import('@developmentseed/deck.gl-geotiff')
  // The build number keeps ids unique when the same scene is shown again while its previous
  // layer is still drawn underneath. Downloaded bytes live in the shared range-reader cache,
  // not in the layer, so a new layer for a scene seen before is still quick.
  return new COGLayer({
    id: `sentinel-2-true-color-${scene.sceneId}-${buildNumber}`,
    source: scene.trueColorUrl,
    onViewportLoad: callbacks.onViewportLoad,
    onTileError: callbacks.onTileError,
  })
}

export interface BuiltLayer {
  sentinel2Layer: Layer
  sceneId: string
  /** Increments for every layer built, so re-showing the same scene counts as a new load. */
  buildNumber: number
}

export interface Sentinel2LayerStack {
  /** The layer for the requested scene. May still be loading. */
  currentLayer: BuiltLayer | null
  /** The last fully loaded layer, drawn underneath until the current one has loaded. */
  previousLoadedLayer: BuiltLayer | null
  viewportLoadedBuildNumber: number | null
  hasLoadFailed: boolean
}

export type Sentinel2LayerAction =
  | { type: 'layer-built'; builtLayer: BuiltLayer }
  | { type: 'viewport-loaded'; buildNumber: number }
  | { type: 'load-failed' }

export const initialSentinel2LayerStack: Sentinel2LayerStack = {
  currentLayer: null,
  previousLoadedLayer: null,
  viewportLoadedBuildNumber: null,
  hasLoadFailed: false,
}

/**
 * Keeps the last fully loaded scene drawn under a new one until the new one's tiles in view
 * have arrived, so switching scenes never flashes the bare basemap.
 */
export function sentinel2LayerStackReducer(
  layerStack: Sentinel2LayerStack,
  action: Sentinel2LayerAction,
): Sentinel2LayerStack {
  switch (action.type) {
    case 'layer-built': {
      const { currentLayer } = layerStack
      const isCurrentLayerLoaded =
        currentLayer !== null && currentLayer.buildNumber === layerStack.viewportLoadedBuildNumber
      return {
        ...layerStack,
        currentLayer: action.builtLayer,
        // If the user switches again before the new scene loads, keep the last loaded one.
        previousLoadedLayer: isCurrentLayerLoaded ? currentLayer : layerStack.previousLoadedLayer,
        hasLoadFailed: false,
      }
    }
    case 'viewport-loaded': {
      const isCurrentLayer = layerStack.currentLayer?.buildNumber === action.buildNumber
      return {
        ...layerStack,
        viewportLoadedBuildNumber: action.buildNumber,
        previousLoadedLayer: isCurrentLayer ? null : layerStack.previousLoadedLayer,
      }
    }
    case 'load-failed':
      // Don't leave an old scene showing under a card that names a different one.
      return { ...layerStack, previousLoadedLayer: null, hasLoadFailed: true }
  }
}

interface Sentinel2LayerState {
  /** Bottom to top: the previous loaded scene (while switching), then the current one. */
  sentinel2Layers: Layer[]
  /** True from the moment a scene is requested until every tile in view has loaded. */
  isLoading: boolean
  hasLoadFailed: boolean
}

/** Builds the Sentinel-2 layers for a scene, or returns none when `scene` is null (hidden). */
export function useSentinel2Layer(scene: Sentinel2Scene | null): Sentinel2LayerState {
  const [layerStack, dispatchLayerAction] = useReducer(
    sentinel2LayerStackReducer,
    initialSentinel2LayerStack,
  )
  const buildCounterRef = useRef(0)

  useEffect(() => {
    if (!scene) {
      return
    }
    let isCancelled = false
    buildCounterRef.current += 1
    const buildNumber = buildCounterRef.current

    createSentinel2TrueColorLayer(scene, buildNumber, {
      onViewportLoad: () => {
        if (!isCancelled) {
          dispatchLayerAction({ type: 'viewport-loaded', buildNumber })
        }
      },
      onTileError: () => {
        if (!isCancelled) {
          dispatchLayerAction({ type: 'load-failed' })
        }
      },
    })
      .then((sentinel2Layer) => {
        if (!isCancelled) {
          dispatchLayerAction({
            type: 'layer-built',
            builtLayer: { sentinel2Layer, sceneId: scene.sceneId, buildNumber },
          })
        }
      })
      .catch(() => {
        if (!isCancelled) {
          dispatchLayerAction({ type: 'load-failed' })
        }
      })
    return () => {
      isCancelled = true
    }
  }, [scene])

  const { currentLayer, previousLoadedLayer, viewportLoadedBuildNumber, hasLoadFailed } = layerStack

  const sentinel2Layers = useMemo(() => {
    if (!scene) {
      return []
    }
    return [previousLoadedLayer, currentLayer]
      .filter((builtLayer) => builtLayer !== null)
      .map((builtLayer) => builtLayer.sentinel2Layer)
  }, [scene, previousLoadedLayer, currentLayer])

  const isLoading =
    scene !== null &&
    !hasLoadFailed &&
    (currentLayer?.sceneId !== scene.sceneId ||
      currentLayer.buildNumber !== viewportLoadedBuildNumber)

  return { sentinel2Layers, isLoading, hasLoadFailed }
}
