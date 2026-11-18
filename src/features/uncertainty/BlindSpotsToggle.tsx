import { EyeOffIcon } from 'lucide-react'
import { Button } from '@/design-system/components/ui/button'
import {
  MAP_CONTROL_CLASS_NAME,
  MAP_CONTROL_IDLE_CLASS_NAME,
} from '@/features/map/map-control-style'
import { cn } from '@/lib/utils'

interface BlindSpotsToggleProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/**
 * The map's main way into the Blind spots view: a labelled toggle button beside the legend.
 * The visible On/Off repeats aria-pressed for sighted users, so it's hidden from screen readers.
 */
export function BlindSpotsToggle({ isOn, onChange }: BlindSpotsToggleProps) {
  return (
    <Button
      variant={isOn ? 'default' : 'outline'}
      size="sm"
      aria-pressed={isOn}
      onClick={() => onChange(!isOn)}
      className={cn(MAP_CONTROL_CLASS_NAME, !isOn && MAP_CONTROL_IDLE_CLASS_NAME)}
    >
      <EyeOffIcon aria-hidden="true" />
      Blind spots
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full px-1.5 text-[10px] font-medium',
          // Both pass AA at 10 px: On is inverted (teal on the button's text colour), Off
          // uses 75% foreground on muted (muted-foreground on muted doesn't pass).
          isOn ? 'bg-primary-foreground text-primary' : 'bg-muted text-foreground/75',
        )}
      >
        {isOn ? 'On' : 'Off'}
      </span>
    </Button>
  )
}
