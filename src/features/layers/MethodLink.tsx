import { Link } from '@tanstack/react-router'
import { InfoIcon } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/ui/tooltip'

/** The anchor on the About page that MethodLink points at. */
export const SOURCES_AND_METHOD_ANCHOR = 'sources-and-method'

/**
 * An info icon beside the Layers tab's label, linking to where every layer comes from and how
 * the scenes were picked. The tooltip is a hint; the accessible name carries the meaning.
 */
export function MethodLink() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            to="/about"
            hash={SOURCES_AND_METHOD_ANCHOR}
            aria-label="Sources and method"
            className="grid size-6 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        }
      >
        <InfoIcon aria-hidden="true" className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="bottom">Sources and method</TooltipContent>
    </Tooltip>
  )
}
