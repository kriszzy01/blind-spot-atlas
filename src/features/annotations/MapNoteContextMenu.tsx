import { EyeOffIcon, MessageSquarePlusIcon, TelescopeIcon } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/design-system/components/ui/context-menu'
import { isInStudyArea } from '@/features/annotations/annotation-draft'
import type { NoteStart } from '@/features/annotations/annotation-ui-store'

interface MapNoteContextMenuProps {
  /** The map itself; the menu opens on right-click, or a long press on touch screens. */
  children: ReactNode
  /** Converts a screen position to a map point, or null if the map isn't ready. */
  pointFromScreen: (clientX: number, clientY: number) => readonly [number, number] | null
  /** `startsAs` says which item was chosen, so the form starts accordingly. */
  onAddNoteAt: (point: readonly [number, number], startsAs: NoteStart) => void
}

/**
 * The map's right-click menu: a quick way to start a note exactly where you clicked. It is
 * a shortcut only; the "Add a note" button and crosshair are the path that works for
 * everyone, keyboard included.
 */
export function MapNoteContextMenu({
  children,
  pointFromScreen,
  onAddNoteAt,
}: MapNoteContextMenuProps) {
  const [menuPoint, setMenuPoint] = useState<readonly [number, number] | null>(null)
  // The menu renders here, inside the Map region, so it belongs to a landmark (axe "region").
  const menuContainerRef = useRef<HTMLDivElement>(null)
  const recordPoint = (event: { clientX: number; clientY: number }) => {
    setMenuPoint(pointFromScreen(event.clientX, event.clientY))
  }

  return (
    <>
      <div ref={menuContainerRef} />
      <ContextMenu>
        <ContextMenuTrigger
          className="absolute inset-0 select-auto"
          onContextMenu={recordPoint}
          // A long press opens the menu on touch screens without a contextmenu event everywhere.
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') recordPoint(event)
          }}
        >
          {children}
        </ContextMenuTrigger>
        <ContextMenuContent container={menuContainerRef}>
          {menuPoint && isInStudyArea(menuPoint) ? (
            <>
              <ContextMenuItem onClick={() => onAddNoteAt(menuPoint, 'note')}>
                <MessageSquarePlusIcon aria-hidden="true" />
                Add a note here
              </ContextMenuItem>
              <ContextMenuItem onClick={() => onAddNoteAt(menuPoint, 'blind-spot')}>
                <EyeOffIcon aria-hidden="true" />
                Flag a blind spot here
              </ContextMenuItem>
              <ContextMenuItem onClick={() => onAddNoteAt(menuPoint, 'proposal')}>
                <TelescopeIcon aria-hidden="true" />
                Propose an observation here
              </ContextMenuItem>
            </>
          ) : (
            <ContextMenuItem disabled>Outside the study area: no notes here</ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>
    </>
  )
}
