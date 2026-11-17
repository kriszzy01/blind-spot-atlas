import { useId } from 'react'
import type { DataCardContent } from '@/features/layers/data-card-schema'

interface DataCardProps {
  dataCard: DataCardContent
}

/**
 * Renders any layer's data card: each claim with numbered references that open their
 * source (or jump to it in the list when it has no URL), a visible "TODO: verify" on
 * anything unchecked, and the numbered source list below.
 */
export function DataCard({ dataCard }: DataCardProps) {
  const sourceAnchorPrefix = useId()
  const sourceNumbers = new Map(
    dataCard.sources.map((source, sourceIndex) => [source.id, sourceIndex + 1]),
  )
  const sourcesById = new Map(dataCard.sources.map((source) => [source.id, source]))

  return (
    <div className="space-y-3 text-xs">
      <dl className="space-y-1.5">
        {dataCard.fields.map((field) => (
          <div key={field.term} className="flex gap-3">
            <dt className="w-24 shrink-0 text-muted-foreground">{field.term}</dt>
            <dd className="min-w-0 text-pretty">
              {field.value}
              {field.sourceIds
                .toSorted(
                  (firstId, secondId) =>
                    (sourceNumbers.get(firstId) ?? 0) - (sourceNumbers.get(secondId) ?? 0),
                )
                .map((sourceId) => {
                  const sourceNumber = sourceNumbers.get(sourceId)
                  const source = sourcesById.get(sourceId)
                  // Opens the evidence directly when it has a URL; otherwise jumps to the list.
                  return (
                    <sup key={sourceId} className="ml-0.5">
                      {source?.url ? (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Source ${sourceNumber}: ${source.label} (opens in a new tab)`}
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          [{sourceNumber}]
                        </a>
                      ) : (
                        <a
                          href={`#${sourceAnchorPrefix}-${sourceId}`}
                          aria-label={`Source ${sourceNumber}: ${source?.label ?? sourceId} (listed below)`}
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          [{sourceNumber}]
                        </a>
                      )}
                    </sup>
                  )
                })}
              {field.needsVerification ? (
                <span className="ml-1.5 rounded-sm border border-border px-1 font-mono text-muted-foreground">
                  TODO: verify
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-border pt-2">
        <p className="font-medium text-muted-foreground">Sources</p>
        <ol className="mt-1 list-decimal space-y-1 pl-4 text-muted-foreground">
          {dataCard.sources.map((source) => (
            <li key={source.id} id={`${sourceAnchorPrefix}-${source.id}`} className="text-pretty">
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-words text-foreground underline underline-offset-2"
                >
                  {source.label}
                </a>
              ) : (
                source.label
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
