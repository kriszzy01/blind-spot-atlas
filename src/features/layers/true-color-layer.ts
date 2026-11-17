import type { MultiCOGLayer } from '@developmentseed/deck.gl-geotiff'
import { useEffect, useEffectEvent, useMemo, useReducer, useRef } from 'react'
import type { ReflectanceEncoding } from '@/features/layers/scene-manifest-schema'

/**
 * Reflectance shown as full white, for every imagery layer. A display choice, not a sensor
 * property: 0.2 was picked on 17 Nov 2026 by comparing against ESA's true-colour (TCI) image
 * of the same Sentinel-2 scene. Using the same value for Landsat keeps the 10 m vs 30 m
 * comparison about resolution, not about a different colour stretch.
 */
export const TRUE_COLOR_DISPLAY_MAX_REFLECTANCE = 0.2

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

/** One scene's red, green and blue bands, ready to composite into true colour. */
export interface TrueColorSource {
  /**
   * Identifies what is drawn. Changing it builds a new layer: a new scene, another sensor,
   * or freshly signed URLs. The previous loaded layer stays underneath until it is ready.
   */
  sourceKey: string
  bandUrls: { red: string; green: string; blue: string }
  reflectanceEncoding: ReflectanceEncoding
}

interface TrueColorLayerCallbacks {
  /** Every tile in the current view has loaded. */
  onViewportLoad: () => void
  /** A tile failed to load or decode. */
  onTileError: () => void
}

/**
 * Lazily loads the raster libraries and builds a layer that composites a scene's red, green
 * and blue bands into true colour. Built once per source; pixel resampling is changed later
 * by cloning, which keeps the tiles already loaded.
 */
export async function createTrueColorLayer(
  source: TrueColorSource,
  buildNumber: number,
  callbacks: TrueColorLayerCallbacks,
): Promise<MultiCOGLayer> {
  const [{ MultiCOGLayer }, { FilterNoDataVal, LinearRescale }] = await Promise.all([
    import('@developmentseed/deck.gl-geotiff'),
    import('@developmentseed/deck.gl-raster/gpu-modules'),
  ])
  const { reflectanceEncoding } = source
  // The build number keeps ids unique when the same source is shown again while its previous
  // layer is still drawn underneath. Downloaded bytes live in the shared range-reader cache,
  // not in the layer, so a new layer for a source seen before is still quick.
  return new MultiCOGLayer({
    id: `true-color-${source.sourceKey}-${buildNumber}`,
    source: source.bandUrls,
    composite: { r: 'red', g: 'green', b: 'blue' },
    renderPipeline: [
      // Outside the image: drawn as nothing, never as black "land".
      { module: FilterNoDataVal, props: { value: reflectanceEncoding.nodata / UINT16_MAX } },
      {
        module: LinearRescale,
        props: {
          rescaleMin: reflectanceToShaderValue(0, reflectanceEncoding),
          rescaleMax: reflectanceToShaderValue(
            TRUE_COLOR_DISPLAY_MAX_REFLECTANCE,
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
  layer: MultiCOGLayer
  sourceKey: string
  /** Increments for every layer built, so re-showing the same source counts as a new load. */
  buildNumber: number
}

export interface TrueColorLayerStack {
  /** The layer for the requested source. May still be loading. */
  currentLayer: BuiltLayer | null
  /** The last fully loaded layer, drawn underneath until the current one has loaded. */
  previousLoadedLayer: BuiltLayer | null
  viewportLoadedBuildNumber: number | null
  hasLoadFailed: boolean
}

export type TrueColorLayerAction =
  | { type: 'layer-built'; builtLayer: BuiltLayer }
  | { type: 'viewport-loaded'; buildNumber: number }
  | { type: 'load-failed' }

export const initialTrueColorLayerStack: TrueColorLayerStack = {
  currentLayer: null,
  previousLoadedLayer: null,
  viewportLoadedBuildNumber: null,
  hasLoadFailed: false,
}

/**
 * Keeps the last fully loaded image drawn under a new one until the new one's tiles in view
 * have arrived, so switching scenes or sensors never flashes the bare basemap.
 */
export function trueColorLayerStackReducer(
  layerStack: TrueColorLayerStack,
  action: TrueColorLayerAction,
): TrueColorLayerStack {
  switch (action.type) {
    case 'layer-built': {
      const { currentLayer } = layerStack
      const isCurrentLayerLoaded =
        currentLayer !== null && currentLayer.buildNumber === layerStack.viewportLoadedBuildNumber
      return {
        ...layerStack,
        currentLayer: action.builtLayer,
        // If the user switches again before the new image loads, keep the last loaded one.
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
      // Don't leave an old image showing under a card that names a different one.
      return { ...layerStack, previousLoadedLayer: null, hasLoadFailed: true }
  }
}

interface TrueColorLayerOptions {
  /**
   * Hard-edged squares once pixels are visibly enlarged (isSensorPixelVisiblyEnlarged),
   * smooth otherwise. Changing it re-draws loaded tiles; nothing is downloaded again.
   */
  resampling: PixelResampling
}

interface TrueColorLayerState {
  /** Bottom to top: the previous loaded image (while switching), then the current one. */
  layers: MultiCOGLayer[]
  /** True from the moment a source is requested until every tile in view has loaded. */
  isLoading: boolean
  hasLoadFailed: boolean
}

/**
 * Builds the true-colour layers for one source at a time.
 * - A source: draw it (keeping the previous image underneath until it loads).
 * - 'pending': the next source isn't ready yet (e.g. awaiting an access token); keep what
 *   is on screen and report loading.
 * - null: hidden, draw nothing.
 */
export function useTrueColorLayer(
  source: TrueColorSource | 'pending' | null,
  { resampling }: TrueColorLayerOptions,
): TrueColorLayerState {
  const [layerStack, dispatchLayerAction] = useReducer(
    trueColorLayerStackReducer,
    initialTrueColorLayerStack,
  )
  const buildCounterRef = useRef(0)
  const sourceKey = source === null || source === 'pending' ? null : source.sourceKey
  // Rebuild only when the key changes; read the rest of the source without depending on it.
  const readRequestedSource = useEffectEvent(() => source)

  useEffect(() => {
    const requestedSource = readRequestedSource()
    if (sourceKey === null || requestedSource === null || requestedSource === 'pending') {
      return
    }
    let isCancelled = false
    buildCounterRef.current += 1
    const buildNumber = buildCounterRef.current

    createTrueColorLayer(requestedSource, buildNumber, {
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
      .then((layer) => {
        if (!isCancelled) {
          dispatchLayerAction({
            type: 'layer-built',
            builtLayer: { layer, sourceKey: requestedSource.sourceKey, buildNumber },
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
  }, [sourceKey])

  const { currentLayer, previousLoadedLayer, viewportLoadedBuildNumber, hasLoadFailed } = layerStack
  const isHidden = source === null

  const layers = useMemo(() => {
    if (isHidden) {
      return []
    }
    return [previousLoadedLayer, currentLayer]
      .filter((builtLayer) => builtLayer !== null)
      .map((builtLayer) => builtLayer.layer.clone({ resampling }))
  }, [isHidden, previousLoadedLayer, currentLayer, resampling])

  const isLoading =
    !isHidden &&
    !hasLoadFailed &&
    (sourceKey === null ||
      currentLayer?.sourceKey !== sourceKey ||
      currentLayer.buildNumber !== viewportLoadedBuildNumber)

  return { layers, isLoading, hasLoadFailed }
}
