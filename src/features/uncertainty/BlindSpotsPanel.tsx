import { LayerRow } from '@/features/layers/LayerRow'

interface BlindSpotsPanelProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/**
 * The Blind spots view's switch in the Layers tab. What each gap pattern means lives in the
 * map legend, so the panel stays short enough not to scroll.
 */
export function BlindSpotsPanel({ isOn, onChange }: BlindSpotsPanelProps) {
  return (
    <LayerRow
      layerId="blind-spots"
      title="Blind spots view"
      description="Dims the imagery so what this map can't see comes first."
      isVisible={isOn}
      onVisibilityChange={onChange}
    />
  )
}
