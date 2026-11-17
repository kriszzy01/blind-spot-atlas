import { useEffect, useState } from 'react'
import { type CloudMask, cloudMaskSchema } from '@/features/uncertainty/cloud-mask-schema'

// One lazy chunk per mask file: only the mask for the scene on screen is ever downloaded.
const cloudMaskLoaders = import.meta.glob<unknown>('../../../data/cloud-masks/*.json', {
  import: 'default',
})

function loaderFor(sceneId: string) {
  const entry = Object.entries(cloudMaskLoaders).find(([path]) => path.endsWith(`/${sceneId}.json`))
  return entry?.[1]
}

/** Loads and validates one scene's cloud mask; resolves to null if the scene has none. */
export async function loadCloudMask(sceneId: string): Promise<CloudMask | null> {
  const load = loaderFor(sceneId)
  return load ? cloudMaskSchema.parse(await load()) : null
}

/**
 * The cloud mask for the scene on screen, or null while loading, when hidden (`sceneId`
 * null), or when the scene has no mask file. Keeps the previous mask until the next arrives.
 */
export function useCloudMask(sceneId: string | null): CloudMask | null {
  const [loaded, setLoaded] = useState<{ sceneId: string; mask: CloudMask | null } | null>(null)

  useEffect(() => {
    if (sceneId === null) {
      return
    }
    let isCancelled = false
    loadCloudMask(sceneId)
      .then((mask) => {
        if (!isCancelled) {
          setLoaded({ sceneId, mask })
        }
      })
      .catch(() => {
        // A missing or malformed mask must not break the map; show none rather than a guess.
        if (!isCancelled) {
          setLoaded({ sceneId, mask: null })
        }
      })
    return () => {
      isCancelled = true
    }
  }, [sceneId])

  return sceneId === null ? null : loaded?.sceneId === sceneId ? loaded.mask : null
}
