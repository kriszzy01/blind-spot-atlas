import type { Layer } from '@deck.gl/core'
import { useEffect, useState } from 'react'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'

/** Lazily loads deck.gl-geotiff and builds a layer that streams a scene's true-colour COG. */
export async function createSentinel2TrueColorLayer(scene: Sentinel2Scene): Promise<Layer> {
  const { COGLayer } = await import('@developmentseed/deck.gl-geotiff')
  // One id per scene: switching scenes swaps layers, and the shared range-reader cache keeps
  // tiles already downloaded, so switching back is instant.
  return new COGLayer({ id: `sentinel-2-true-color-${scene.sceneId}`, source: scene.trueColorUrl })
}

interface Sentinel2LayerState {
  sentinel2Layer: Layer | null
  hasLoadFailed: boolean
}

/**
 * Builds the Sentinel-2 layer for a scene, or returns no layer when `scene` is null (hidden).
 * While a new scene's layer is being built, the previous one stays on screen.
 */
export function useSentinel2Layer(scene: Sentinel2Scene | null): Sentinel2LayerState {
  const [loadedLayer, setLoadedLayer] = useState<Layer | null>(null)
  const [hasLoadFailed, setHasLoadFailed] = useState(false)

  useEffect(() => {
    if (!scene) {
      return
    }
    let isCancelled = false
    createSentinel2TrueColorLayer(scene)
      .then((sentinel2Layer) => {
        if (!isCancelled) {
          setLoadedLayer(sentinel2Layer)
          setHasLoadFailed(false)
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setHasLoadFailed(true)
        }
      })
    return () => {
      isCancelled = true
    }
  }, [scene])

  return { sentinel2Layer: scene ? loadedLayer : null, hasLoadFailed }
}
