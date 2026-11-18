import { useEffect, useState } from 'react'
import { type PixelGrid, pixelGridSchema } from '@/features/layers/pixel-grid-schema'

/** Loads and validates Sentinel-2's pixel edges (a lazy chunk, about 30 kB). */
export async function loadSentinel2PixelGrid(): Promise<PixelGrid> {
  const { default: pixelGridJson } = await import('../../../data/pixel-grid-sentinel2.json')
  return pixelGridSchema.parse(pixelGridJson)
}

/**
 * Sentinel-2's real pixel edges while `isNeeded` (past finest detail, Sentinel-2 on screen),
 * else null. Fetched the first time it's needed, then kept; a failed load shows no grid
 * rather than a guessed one.
 */
export function usePixelGrid(isNeeded: boolean): PixelGrid | null {
  const [pixelGrid, setPixelGrid] = useState<PixelGrid | null>(null)
  const hasLoaded = pixelGrid !== null

  useEffect(() => {
    if (!isNeeded || hasLoaded) return
    let isCancelled = false
    loadSentinel2PixelGrid()
      .then((loadedGrid) => {
        if (!isCancelled) setPixelGrid(loadedGrid)
      })
      .catch(() => {
        // No grid is honest; the enlarged pixels still show their size on their own.
      })
    return () => {
      isCancelled = true
    }
  }, [isNeeded, hasLoaded])

  return isNeeded ? pixelGrid : null
}
