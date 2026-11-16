import type { MapboxOverlay } from '@deck.gl/mapbox'
import type { Map as MaplibreMap } from 'maplibre-gl'

/**
 * Lazily loads deck.gl and adds an interleaved overlay to the map, so data layers draw
 * inside MapLibre's WebGL context, beneath basemap labels. Layers are added in later steps.
 */
export async function loadDeckOverlay(): Promise<MapboxOverlay> {
  const { MapboxOverlay } = await import('@deck.gl/mapbox')
  return new MapboxOverlay({ interleaved: true, layers: [] })
}

/** Adds the overlay to the map. Removing the map later also removes the overlay. */
export function attachDeckOverlay(map: MaplibreMap, deckOverlay: MapboxOverlay): void {
  map.addControl(deckOverlay)
}
