import { PlusIcon } from 'lucide-react'
import { Button } from '@/design-system/components/ui/button'
import {
  MAP_CONTROL_CLASS_NAME,
  MAP_CONTROL_IDLE_CLASS_NAME,
} from '@/features/map/map-control-style'
import { cn } from '@/lib/utils'

/**
 * "Add a note" on the map, labelled, not just an icon. It starts the same crosshair flow as
 * the Notes tab's button, so keyboard users aim at the map centre with the arrow keys.
 */
export function AddNoteMapButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn(MAP_CONTROL_CLASS_NAME, MAP_CONTROL_IDLE_CLASS_NAME)}
    >
      <PlusIcon aria-hidden="true" />
      Add a note
    </Button>
  )
}
