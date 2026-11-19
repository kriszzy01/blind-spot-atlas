import { beforeEach, describe, expect, it } from 'vitest'
import { AIR_QUALITY_LAYER_ID, useLayerUiStore } from '@/features/layers/layer-ui-store'

describe('layer-ui-store: stations', () => {
  beforeEach(() => {
    useLayerUiStore.setState({
      openLayerDetails: {},
      selectedStationId: null,
      popupStationId: null,
      stationRevealRequest: null,
    })
  })

  it('keeps the station selected after its card closes, as a note does', () => {
    useLayerUiStore.getState().openStationPopup(7)
    useLayerUiStore.getState().closeStationPopup()
    expect(useLayerUiStore.getState()).toMatchObject({ selectedStationId: 7, popupStationId: null })
  })

  it('"More in panel" closes the card, opens the data card and asks for the row', () => {
    useLayerUiStore.getState().openStationPopup(7)
    useLayerUiStore.getState().revealStationInPanel(7)
    const state = useLayerUiStore.getState()
    expect(state.popupStationId).toBeNull()
    expect(state.openLayerDetails[AIR_QUALITY_LAYER_ID]).toBe(true)
    expect(state.stationRevealRequest?.locationId).toBe(7)

    // Asking again for the same station is a new request, so the list scrolls again.
    const firstNonce = state.stationRevealRequest?.nonce
    useLayerUiStore.getState().revealStationInPanel(7)
    expect(useLayerUiStore.getState().stationRevealRequest?.nonce).not.toBe(firstNonce)
  })

  it('forgets the station when the layer goes', () => {
    useLayerUiStore.getState().openStationPopup(7)
    useLayerUiStore.getState().clearStationSelection()
    expect(useLayerUiStore.getState()).toMatchObject({
      selectedStationId: null,
      popupStationId: null,
      stationRevealRequest: null,
    })
  })
})
