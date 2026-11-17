import type { Layer } from '@deck.gl/core'
import type { MultiCOGLayer } from '@developmentseed/deck.gl-geotiff'
import { useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReflectanceEncoding, Sentinel2Scene } from '@/features/layers/scene-manifest-schema'

/**
 * Reflectance shown as full white. A display choice, not a sensor property: 0.2 was picked
 * on 17 Nov 2026 by comparing against ESA's own true-colour (TCI) image of the same scene,
 * so the band composite looks the way the earlier TCI layer did.
 */
export const SENTINEL2_DISPLAY_MAX_REFLECTANCE = 0.2

/** uint16 bands reach the shader normalised to 0–1 (value ÷ 65535). */
const UINT16_MAX = 65_535

/**
 * Where a reflectance lands in the shader's 0–1 range, given how the band stores it
 * (reflectance = stored × scale + offset).
 */
export function reflectanceToShaderValue(
  reflectance: number,
  encoding: ReflectanceEncoding,
): number {
  return (reflectance - encoding.offset) / encoding.scale / UINT16_MAX
}

/** "linear" smooths pixels; "nearest" draws each one as a hard-edged square. */
export type PixelResampling = 'linear' | 'nearest'

interface Sentinel2LayerCallbacks {
  /** Every tile in the current view has loaded. */
  onViewportLoad: () => void
  /** A tile failed to load or decode. */
  onTileError: () => void
}

/**
 * Lazily loads the raster libraries and builds a layer that composites a scene's 10 m red,
 * green and blue bands into true colour. Built once per scene; pixel resampling is changed
 * later by cloning, which keeps the tiles already loaded.
 */
export async function createSentinel2TrueColorLayer(
  scene: Sentinel2Scene,
  buildNumber: number,
  callbacks: Sentinel2LayerCallbacks,
): Promise<MultiCOGLayer> {
  const [{ MultiCOGLayer }, { FilterNoDataVal, LinearRescale }] = await Promise.all([
    import('@developmentseed/deck.gl-geotiff'),
    import('@developmentseed/deck.gl-raster/gpu-modules'),
  ])
  const { reflectanceEncoding } = scene
  // The build number keeps ids unique when the same scene is shown again while its previous
  // layer is still drawn underneath. Downloaded bytes live in the shared range-reader cache,
  // not in the layer, so a new layer for a scene seen before is still quick.
  return new MultiCOGLayer({
    id: `sentinel-2-true-color-${scene.sceneId}-${buildNumber}`,
    source: scene.bandUrls,
    composite: { r: 'red', g: 'green', b: 'blue' },
    renderPipeline: [
      // Outside the image: drawn as nothing, never as black "land".
      { module: FilterNoDataVal, props: { value: reflectanceEncoding.nodata / UINT16_MAX } },
      {
        module: LinearRescale,
        props: {
          rescaleMin: reflectanceToShaderValue(0, reflectanceEncoding),
          rescaleMax: reflectanceToShaderValue(
            SENTINEL2_DISPLAY_MAX_REFLECTANCE,
            reflectanceEncoding,
          ),
        },
      },
    ],
    resampling: 'linear',
    onViewportLoad: callbacks.onViewportLoad,
    onTileError: callbacks.onTileError,
  })
}

export interface BuiltLayer {
  sentinel2Layer: MultiCOGLayer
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

interface Sentinel2LayerOptions {
  /**
   * Hard-edged squares once pixels are visibly enlarged (isSensorPixelVisiblyEnlarged),
   * smooth otherwise. Changing it re-draws loaded tiles; nothing is downloaded again.
   */
  resampling: PixelResampling
}

/** Builds the Sentinel-2 layers for a scene, or returns none when `scene` is null (hidden). */
export function useSentinel2Layer(
  scene: Sentinel2Scene | null,
  { resampling }: Sentinel2LayerOptions,
): Sentinel2LayerState {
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
      .map((builtLayer) => builtLayer.sentinel2Layer.clone({ resampling }))
  }, [scene, previousLoadedLayer, currentLayer, resampling])

  const isLoading =
    scene !== null &&
    !hasLoadFailed &&
    (currentLayer?.sceneId !== scene.sceneId ||
      currentLayer.buildNumber !== viewportLoadedBuildNumber)

  return { sentinel2Layers, isLoading, hasLoadFailed }
}
