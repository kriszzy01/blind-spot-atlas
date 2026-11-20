import { ChevronDownIcon, CrosshairIcon } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Button } from '@/design-system/components/ui/button'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import {
  annotationKindColorVars,
  annotationKindLabels,
  describeSourceImage,
  isAnnotationStale,
  readableLayerLabels,
  roughSizeLabels,
  speculationFramingLabels,
} from '@/features/annotations/annotation-format'
import { type Annotation, annotationStatus } from '@/features/annotations/annotation-schema'
import { DeleteNoteButton } from '@/features/annotations/DeleteNoteButton'
import { formatSceneDate } from '@/features/layers/scene-format'
import { ReviewStatusLabel } from '@/features/review/ReviewStatusLabel'
import { cn } from '@/lib/utils'

interface AnnotationListProps {
  annotations: readonly Annotation[]
  /** The image on the map (Sentinel-2 or Landsat scene id), or null when imagery is off. */
  imageOnScreenSceneId: string | null
  selectedAnnotationId: string | null
  /** Expands or collapses a note in place. Reading never moves the map. */
  onToggle: (annotationId: string) => void
  /** Flies the map to the note's stored view. */
  onLocate: (annotationId: string) => void
  /** "More in panel": scroll this note to the middle of the panel (a new nonce scrolls again). */
  revealRequest: { annotationId: string; nonce: number } | null
  /** Deletes a note on this device (seeds included: hidden here from then on). */
  onDelete: (annotationId: string) => void
  /** Notes left out by the current view (the Blind spots view shows only flagged ones). */
  hiddenNoteCount?: number
}

/** The kind's required field, labelled. */
function kindSpecificDetail(annotation: Annotation): { term: string; value: string } {
  switch (annotation.kind) {
    case 'measurement':
      return { term: 'Method or source', value: annotation.methodOrSource }
    case 'interpretation':
      return {
        term: 'Layers read',
        value: annotation.layersRead.map((layerId) => readableLayerLabels[layerId]).join(', '),
      }
    case 'situated-knowledge':
      return { term: 'Relationship to the place', value: annotation.relationshipToPlace }
    case 'speculation':
      return {
        term: 'Framing',
        value: annotation.observationMethod
          ? `${speculationFramingLabels[annotation.framing]}. How: ${annotation.observationMethod}`
          : speculationFramingLabels[annotation.framing],
      }
  }
}

/**
 * Every note on the map as a list: the keyboard and screen-reader route to the markers.
 * Opening a note highlights it on the map and moves the map to it.
 */
export function AnnotationList({
  annotations,
  imageOnScreenSceneId,
  selectedAnnotationId,
  onToggle,
  onLocate,
  revealRequest,
  onDelete,
  hiddenNoteCount = 0,
}: AnnotationListProps) {
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const hasIllustrativeNotes = annotations.some((annotation) => annotation.isIllustrative)

  // Only "More in panel" scrolls the list: reading or clicking a marker never moves it.
  useEffect(() => {
    if (!revealRequest) return
    const revealedItem = listRef.current?.querySelector<HTMLElement>(
      `[data-annotation-id="${CSS.escape(revealRequest.annotationId)}"]`,
    )
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    revealedItem?.scrollIntoView?.({
      block: 'center',
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }, [revealRequest])

  const hiddenNotesLine =
    hiddenNoteCount > 0 ? (
      <p className="text-xs text-muted-foreground">
        {hiddenNoteCount} other {hiddenNoteCount === 1 ? 'note' : 'notes'} hidden in this view
      </p>
    ) : null

  if (annotations.length === 0) {
    return hiddenNotesLine ? (
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">No notes in this view.</p>
        {hiddenNotesLine}
      </div>
    ) : (
      <p className="text-xs text-muted-foreground">No notes yet.</p>
    )
  }

  return (
    <div className="space-y-2">
      {hiddenNotesLine}
      {hasIllustrativeNotes ? (
        <p className="text-xs text-pretty text-muted-foreground">
          These are invented examples at real places, to show the four kinds of note. They are not
          real observations.
        </p>
      ) : null}
      <ul
        ref={listRef}
        id={listId}
        className="divide-y divide-border rounded-lg border border-border"
      >
        {annotations.map((annotation) => {
          const isOpen = annotation.id === selectedAnnotationId
          const isStale = isAnnotationStale(annotation, imageOnScreenSceneId)
          const detailsId = `${listId}-${annotation.id}`
          const kindDetail = kindSpecificDetail(annotation)
          const [longitude, latitude] = annotation.target.point
          return (
            <li
              key={annotation.id}
              data-annotation-id={annotation.id}
              // The open note is highlighted in its kind's hue: a bar on the left and a faint
              // outline. No fill: any tint drops the grey secondary text below AA contrast.
              style={
                isOpen
                  ? {
                      boxShadow: `inset 3px 0 0 var(${annotationKindColorVars[annotation.kind]}), inset 0 0 0 1px color-mix(in oklch, var(${annotationKindColorVars[annotation.kind]}) 45%, transparent)`,
                    }
                  : undefined
              }
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-current={isOpen ? 'true' : undefined}
                aria-controls={detailsId}
                onClick={() => onToggle(annotation.id)}
                className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <AnnotationKindSwatch
                  kind={annotation.kind}
                  className={cn('mt-0.5', isStale && 'opacity-(--grammar-stale-opacity)')}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-pretty">{annotation.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{annotationKindLabels[annotation.kind]}</span>
                    <ReviewStatusLabel status={annotationStatus(annotation)} />
                    {annotation.isBlindSpot ? (
                      <span className="rounded-full border border-border px-1.5 font-medium text-foreground">
                        Blind spot
                      </span>
                    ) : null}
                    {isStale ? (
                      <span className="rounded-sm bg-(--grammar-stale-badge-background) px-1 text-(--grammar-stale-badge-foreground)">
                        {describeSourceImage(annotation)}
                      </span>
                    ) : null}
                  </span>
                </span>
                <ChevronDownIcon
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                    isOpen && 'rotate-180',
                  )}
                />
              </button>
              <div id={detailsId} hidden={!isOpen} className="px-3 pb-3 text-xs">
                <p className="text-pretty">{annotation.text}</p>
                <dl className="mt-2 space-y-1">
                  <div className="flex gap-3">
                    <dt className="w-24 shrink-0 text-muted-foreground">{kindDetail.term}</dt>
                    <dd className="min-w-0 text-pretty">{kindDetail.value}</dd>
                  </div>
                  <div className="flex gap-3">
                    <dt className="w-24 shrink-0 text-muted-foreground">Image</dt>
                    <dd className="min-w-0">
                      {annotation.dataVersion.sensor === 'landsat' ? 'Landsat' : 'Sentinel-2'},{' '}
                      {formatSceneDate(annotation.dataVersion.acquiredAt)}
                      {isStale ? ' (not the image on screen)' : ''}
                    </dd>
                  </div>
                  <div className="flex gap-3">
                    <dt className="w-24 shrink-0 text-muted-foreground">Written</dt>
                    <dd className="min-w-0">
                      {formatSceneDate(annotation.createdAt)} by {annotation.creator.name}
                    </dd>
                  </div>
                  <div className="flex gap-3">
                    <dt className="w-24 shrink-0 text-muted-foreground">Size</dt>
                    <dd className="min-w-0">{roughSizeLabels[annotation.target.roughSize]}</dd>
                  </div>
                  <div className="flex gap-3">
                    <dt className="w-24 shrink-0 text-muted-foreground">Location</dt>
                    <dd className="min-w-0 tabular-nums">
                      {latitude.toFixed(5)}, {longitude.toFixed(5)}
                      {annotation.isLocationUnverified ? (
                        <span className="ml-1.5 rounded-sm border border-border px-1 font-mono text-muted-foreground">
                          TODO: verify
                        </span>
                      ) : null}
                    </dd>
                  </div>
                </dl>
                {annotation.references.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-muted-foreground">
                    {annotation.references.map((reference) => (
                      <li key={reference.url}>
                        <a
                          href={reference.url}
                          target="_blank"
                          rel="noreferrer"
                          className="break-words text-foreground underline underline-offset-2"
                        >
                          {reference.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-2.5 flex gap-1.5">
                  <Button variant="outline" size="xs" onClick={() => onLocate(annotation.id)}>
                    <CrosshairIcon aria-hidden="true" />
                    Show on map
                  </Button>
                  <DeleteNoteButton
                    noteTitle={annotation.title}
                    onConfirm={() => onDelete(annotation.id)}
                  />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
