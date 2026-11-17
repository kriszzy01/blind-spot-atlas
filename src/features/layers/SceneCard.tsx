import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { CheckIcon } from 'lucide-react'
import {
  formatPlatform,
  formatSceneDate,
  formatSceneTime,
  selectionReasonExplanations,
  selectionReasonLabels,
} from '@/features/layers/scene-format'
import type { Sentinel2Scene } from '@/features/layers/scene-manifest-schema'

interface SceneCardProps {
  scene: Sentinel2Scene
}

/** One selectable scene: a Base UI radio rendered as a card. Use inside a RadioGroup. */
export function SceneCard({ scene }: SceneCardProps) {
  const roundedCloudPercent = Math.round(scene.tileCloudCoverPercent)

  return (
    <RadioPrimitive.Root
      value={scene.sceneId}
      className="flex w-full flex-col gap-1 rounded-lg border border-border bg-background p-3 text-left outline-none transition-colors hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary data-checked:ring-1 data-checked:ring-primary"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold tabular-nums">{formatSceneDate(scene.acquiredAt)}</span>
        <span className="flex items-center gap-2">
          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs font-medium">
            {selectionReasonLabels[scene.selectionReason]}
          </span>
          <RadioPrimitive.Indicator className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />
          </RadioPrimitive.Indicator>
        </span>
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {formatPlatform(scene.platform)} · {formatSceneTime(scene.acquiredAt)}
      </span>
      <span className="text-xs text-pretty text-muted-foreground">
        {selectionReasonExplanations[scene.selectionReason]}
      </span>
      <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
        Tile cloud
        <span
          aria-hidden="true"
          className="h-2 flex-1 overflow-hidden rounded-full border border-border bg-background"
        >
          <span
            className="grammar-nodata-hatch block h-full"
            style={{ width: `${roundedCloudPercent}%` }}
          />
        </span>
        {roundedCloudPercent}%
      </span>
    </RadioPrimitive.Root>
  )
}
