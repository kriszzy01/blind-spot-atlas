import type { Layer } from '@deck.gl/core'
import { describe, expect, it } from 'vitest'
import {
  type BuiltLayer,
  initialSentinel2LayerStack,
  type Sentinel2LayerAction,
  sentinel2LayerStackReducer,
} from '@/features/layers/sentinel2-layer'

function makeBuiltLayer(sceneId: string, buildNumber: number): BuiltLayer {
  // The reducer never touches the layer object, so a placeholder stands in for deck.gl.
  const placeholderLayer = { id: `${sceneId}-${buildNumber}` } as unknown as Layer
  return { sentinel2Layer: placeholderLayer, sceneId, buildNumber }
}

function applyActions(actions: Sentinel2LayerAction[]) {
  return actions.reduce(sentinel2LayerStackReducer, initialSentinel2LayerStack)
}

const sceneA = makeBuiltLayer('scene-a', 1)
const sceneB = makeBuiltLayer('scene-b', 2)
const sceneC = makeBuiltLayer('scene-c', 3)

describe('sentinel2LayerStackReducer', () => {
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
