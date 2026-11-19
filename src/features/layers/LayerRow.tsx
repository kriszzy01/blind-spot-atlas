import { InfoIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { Switch } from '@/design-system/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/ui/tooltip'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'

interface LayerRowProps {
  /** Stable id for the data-card disclosure state, e.g. "sentinel-2". */
  layerId: string
  /** Layer name, also the switch's accessible name. */
  title: string
  /** One-line summary under the title, e.g. finest detail and tile. */
  description: string
  /** Short source attribution shown as a badge, e.g. "Copernicus"; none for a view. */
  sourceName?: string
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  /** The layer's data card, shown when the disclosure is open. */
  children?: ReactNode
}

/**
 * The reusable layer control: name, source badge, visibility switch, and an expandable
 * data card. Every layer in the atlas uses this row, so the panel reads the same way no
 * matter how many datasets arrive.
 */
export function LayerRow({
  layerId,
  title,
  description,
  sourceName,
  isVisible,
  onVisibilityChange,
  children,
}: LayerRowProps) {
  const titleId = useId()
  const descriptionId = useId()
  const detailsId = useId()
  const isDetailsOpen = useLayerUiStore((state) => state.openLayerDetails[layerId] ?? false)
  const toggleLayerDetails = useLayerUiStore((state) => state.toggleLayerDetails)
  const hasDetails = children !== undefined && children !== null

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p id={titleId} className="text-sm font-medium">
              {title}
            </p>
            {sourceName ? (
              <span className="rounded-full border border-border px-1.5 py-px text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {sourceName}
              </span>
            ) : null}
          </div>
          <p id={descriptionId} className="mt-0.5 text-xs text-pretty text-muted-foreground">
            {description}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {hasDetails ? (
            // The tooltip is a hint for pointer and keyboard users; the accessible name and
            // aria-expanded carry the meaning, so touch and screen-reader users lose nothing.
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-expanded={isDetailsOpen}
                    aria-controls={detailsId}
                    aria-label={`${title} data card`}
                    onClick={() => toggleLayerDetails(layerId)}
                    className="aria-expanded:bg-muted aria-expanded:text-foreground"
                  />
                }
              >
                <InfoIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="top">
                {isDetailsOpen ? 'Hide data card' : 'Show data card'}
              </TooltipContent>
            </Tooltip>
          ) : null}
          <Switch
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            checked={isVisible}
            onCheckedChange={onVisibilityChange}
          />
        </div>
      </div>
      {isDetailsOpen && hasDetails ? (
        <div id={detailsId} className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
          {children}
        </div>
      ) : null}
    </div>
  )
}
