import type { MultiCOGLayer } from '@developmentseed/deck.gl-geotiff'
import { describe, expect, it } from 'vitest'
import {
  type BuiltLayer,
  initialTrueColorLayerStack,
  reflectanceToShaderValue,
  TRUE_COLOR_DISPLAY_MAX_REFLECTANCE,
  type TrueColorLayerAction,
  trueColorLayerStackReducer,
} from '@/features/layers/true-color-layer'

function makeBuiltLayer(sceneId: string, buildNumber: number): BuiltLayer {
  // The reducer never touches the layer object, so a placeholder stands in for deck.gl.
  const placeholderLayer = { id: `${sceneId}-${buildNumber}` } as unknown as MultiCOGLayer
  return { layer: placeholderLayer, sourceKey: sceneId, buildNumber }
}

function applyActions(actions: TrueColorLayerAction[]) {
  return actions.reduce(trueColorLayerStackReducer, initialTrueColorLayerStack)
}

const sceneA = makeBuiltLayer('scene-a', 1)
const sceneB = makeBuiltLayer('scene-b', 2)
const sceneC = makeBuiltLayer('scene-c', 3)

describe('reflectanceToShaderValue', () => {
  // Sentinel-2 Collection 1 L2A: reflectance = stored × 0.0001 − 0.1 (from STAC raster:bands).
  const sentinel2Encoding = { scale: 0.0001, offset: -0.1, nodata: 0 }

  it('maps reflectance to the 0–1 value a uint16 band reaches the shader as', () => {
    // Reflectance 0 is stored as 1000; 0.2 as 3000.
    expect(reflectanceToShaderValue(0, sentinel2Encoding)).toBeCloseTo(1000 / 65_535, 8)
    expect(
      reflectanceToShaderValue(TRUE_COLOR_DISPLAY_MAX_REFLECTANCE, sentinel2Encoding),
    ).toBeCloseTo(3000 / 65_535, 8)
  })
})

describe('trueColorLayerStackReducer', () => {
  it('keeps the loaded scene underneath while the next one loads', () => {
    const layerStack = applyActions([
      { type: 'layer-built', builtLayer: sceneA },
      { type: 'viewport-loaded', buildNumber: 1 },
      { type: 'layer-built', builtLayer: sceneB },
    ])

    expect(layerStack.previousLoadedLayer).toBe(sceneA)
    expect(layerStack.currentLayer).toBe(sceneB)
  })

  it('drops the previous scene once the new one has loaded', () => {
    const layerStack = applyActions([
      { type: 'layer-built', builtLayer: sceneA },
      { type: 'viewport-loaded', buildNumber: 1 },
      { type: 'layer-built', builtLayer: sceneB },
      { type: 'viewport-loaded', buildNumber: 2 },
    ])

    expect(layerStack.previousLoadedLayer).toBeNull()
    expect(layerStack.currentLayer).toBe(sceneB)
  })

  it('keeps the last loaded scene when switching twice before the middle one loads', () => {
    const layerStack = applyActions([
      { type: 'layer-built', builtLayer: sceneA },
      { type: 'viewport-loaded', buildNumber: 1 },
      { type: 'layer-built', builtLayer: sceneB },
      { type: 'layer-built', builtLayer: sceneC },
    ])

    expect(layerStack.previousLoadedLayer).toBe(sceneA)
    expect(layerStack.currentLayer).toBe(sceneC)
  })

  it('ignores a late load from a scene that is no longer current', () => {
    const layerStack = applyActions([
      { type: 'layer-built', builtLayer: sceneA },
      { type: 'viewport-loaded', buildNumber: 1 },
      { type: 'layer-built', builtLayer: sceneB },
      { type: 'viewport-loaded', buildNumber: 1 },
    ])

    expect(layerStack.previousLoadedLayer).toBe(sceneA)
  })

  it('stops showing the old scene if the new one fails', () => {
    const layerStack = applyActions([
      { type: 'layer-built', builtLayer: sceneA },
      { type: 'viewport-loaded', buildNumber: 1 },
      { type: 'layer-built', builtLayer: sceneB },
      { type: 'load-failed' },
    ])

    expect(layerStack.previousLoadedLayer).toBeNull()
    expect(layerStack.hasLoadFailed).toBe(true)
  })
})
