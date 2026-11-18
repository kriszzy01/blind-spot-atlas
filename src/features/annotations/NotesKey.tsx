import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import { annotationKindLabels } from '@/features/annotations/annotation-format'
import { annotationKinds } from '@/features/annotations/annotation-schema'

/**
 * The key to the note markers: four kinds, each told by its icon as well as its hue, plus the
 * two looks a marker can take. Always the same four, so it reads as a key, not a list.
 */
export function NotesKey() {
  return (
    <div>
      <p className="text-sm font-medium text-pretty">
        Notes come in four kinds, and are never drawn like data.
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
        {annotationKinds.map((kind) => (
          <li key={kind} className="flex items-center gap-2">
            <AnnotationKindSwatch kind={kind} />
            {annotationKindLabels[kind]}
          </li>
        ))}
      </ul>
      <ul className="mt-3 space-y-2.5 border-t border-border pt-3 text-sm">
        <li className="flex items-center gap-2">
          <AnnotationKindSwatch kind="situated-knowledge" isStale isNeutral />
          Made on another image
          <span className="text-xs text-muted-foreground">· faded</span>
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-5 shrink-0 rounded-full border-[1.5px] border-dashed border-muted-foreground bg-muted-foreground/10"
          />
          Roughly how big
          <span className="text-xs text-muted-foreground">· shown for the open note</span>
        </li>
      </ul>
    </div>
  )
}
