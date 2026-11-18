import { EyeOffIcon } from 'lucide-react'
import { Button } from '@/design-system/components/ui/button'

interface BlindSpotsToggleProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** The map's main way into the Blind spots view: a labelled toggle button beside the legend. */
export function BlindSpotsToggle({ isOn, onChange }: BlindSpotsToggleProps) {
  return (
    <Button
      variant={isOn ? 'default' : 'outline'}
      size="sm"
      aria-pressed={isOn}
      onClick={() => onChange(!isOn)}
      className="pointer-events-auto shadow-sm"
    >
      <EyeOffIcon aria-hidden="true" />
      Blind spots
    </Button>
  )
}
