import type { Layer } from '@deck.gl/core'
import type { MapboxOverlay } from '@deck.gl/mapbox'
import type { Map as MaplibreMap } from 'maplibre-gl'

/**
 * Lazily loads deck.gl and creates an interleaved overlay, so data layers draw inside
 * MapLibre's WebGL context. Interleaving needs our patch to @deck.gl/mapbox (see README).
 */
export async function loadDeckOverlay(onLayerError: () => void): Promise<MapboxOverlay> {
  const { MapboxOverlay } = await import('@deck.gl/mapbox')
  return new MapboxOverlay({ interleaved: true, layers: [], onError: onLayerError })
}

/** Adds the overlay to the map. Removing the map later also removes the overlay. */
export function attachDeckOverlay(map: MaplibreMap, deckOverlay: MapboxOverlay): void {
  map.addControl(deckOverlay)
}

/** The basemap's first label (symbol) layer. Data drawn before it stays under the labels. */
export function findFirstLabelLayerId(map: MaplibreMap): string | undefined {
  return map.getStyle().layers.find((styleLayer) => styleLayer.type === 'symbol')?.id
}

/** Returns copies of the layers that @deck.gl/mapbox will insert beneath the given basemap layer. */
export function placeBeneathLabels(
  deckLayers: readonly Layer[],
  labelLayerId: string | undefined,
): Layer[] {
  // `beforeId` is read by @deck.gl/mapbox but isn't in every layer's prop types, so it is
  // spread in from a variable (no excess-property check) next to `id`, rather than cast.
  const labelPlacementProps = { beforeId: labelLayerId }
  return deckLayers.map((deckLayer) =>
    deckLayer.clone({ id: deckLayer.id, ...labelPlacementProps }),
  )
}
