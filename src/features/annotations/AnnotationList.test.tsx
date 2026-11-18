import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnnotationList } from '@/features/annotations/AnnotationList'
import type { Annotation } from '@/features/annotations/annotation-schema'
import { seedAnnotations } from '@/features/annotations/annotation-store'

const novemberSceneId = 'S2A_T33UUU_20261115T101213_L2A'

function findFloodingCorner(): Annotation {
  const note = seedAnnotations.find(
    (annotation) => annotation.id === 'seed-situated-flooding-corner',
  )
  if (!note) throw new Error('No flooding-corner seed')
  return note
}
const floodingCorner = findFloodingCorner()
/** The flooding corner with a cited source and an unchecked location, to show both render. */
const sourcedNote: Annotation = {
  ...floodingCorner,
  isLocationUnverified: true,
  references: [{ label: 'OpenStreetMap: the field', url: 'https://www.openstreetmap.org/' }],
}

/** The list with real toggle state, as the route wires it. */
function AnnotationListHarness({
  imageOnScreenSceneId,
  annotations = seedAnnotations,
}: {
  imageOnScreenSceneId: string | null
  annotations?: readonly Annotation[]
}) {
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  const [locatedId, setLocatedId] = useState<string | null>(null)
  return (
    <>
      <AnnotationList
        annotations={annotations}
        imageOnScreenSceneId={imageOnScreenSceneId}
        selectedAnnotationId={selectedAnnotationId}
        onToggle={(annotationId) =>
          setSelectedAnnotationId((current) => (current === annotationId ? null : annotationId))
        }
        onLocate={setLocatedId}
        revealRequest={null}
        onDelete={() => {}}
      />
      <output data-testid="located">{locatedId ?? 'none'}</output>
    </>
  )
}

describe('AnnotationList', () => {
  it('says the seeds are invented and lists every note with its kind', () => {
    render(<AnnotationListHarness imageOnScreenSceneId={novemberSceneId} />)

    expect(screen.getByText(/invented examples at real places/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(seedAnnotations.length)
    expect(screen.getAllByText('Speculation')).toHaveLength(1)
    expect(screen.getAllByText('Blind spot').length).toBeGreaterThanOrEqual(2)
  })

  it('labels notes made on another image with that image date', () => {
    const { rerender } = render(<AnnotationListHarness imageOnScreenSceneId={novemberSceneId} />)
    expect(screen.getByText('made on the 08 Aug 2026 image')).toBeInTheDocument()

    rerender(<AnnotationListHarness imageOnScreenSceneId={null} />)
    expect(screen.queryByText('made on the 08 Aug 2026 image')).not.toBeInTheDocument()
  })

  it('opens a note to show its required field, both dates and its sources', async () => {
    const user = userEvent.setup()
    render(
      <AnnotationListHarness imageOnScreenSceneId={novemberSceneId} annotations={[sourcedNote]} />,
    )

    const noteRow = screen.getByRole('button', { name: new RegExp(sourcedNote.title) })
    await user.click(noteRow)

    expect(noteRow).toHaveAttribute('aria-expanded', 'true')
    const details = document.getElementById(noteRow.getAttribute('aria-controls') ?? '')
    if (!details) throw new Error('Note details not found')
    expect(details).toBeVisible()
    expect(within(details).getByText('Relationship to the place')).toBeInTheDocument()
    expect(within(details).getByText('Written')).toBeInTheDocument()
    expect(within(details).getByText('Image')).toBeInTheDocument()
    expect(within(details).getByText('TODO: verify')).toBeInTheDocument()
    expect(within(details).getByText(/by Blind Spot Atlas \(illustrative\)/)).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: /OpenStreetMap/ })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/',
    )
    expect(within(details).getByRole('button', { name: 'Delete' })).toBeInTheDocument()

    await user.click(noteRow)
    expect(noteRow).toHaveAttribute('aria-expanded', 'false')
  })

  it('locates a note only when asked, so reading never moves the map', async () => {
    const user = userEvent.setup()
    render(<AnnotationListHarness imageOnScreenSceneId={novemberSceneId} />)

    await user.click(screen.getByRole('button', { name: new RegExp(floodingCorner.title) }))
    expect(screen.getByTestId('located')).toHaveTextContent('none')

    await user.click(screen.getByRole('button', { name: 'Show on map' }))
    expect(screen.getByTestId('located')).toHaveTextContent(floodingCorner.id)
  })

  it('says how many notes the current view hides, even when it shows none', () => {
    const listProps = {
      imageOnScreenSceneId: novemberSceneId,
      selectedAnnotationId: null,
      onToggle: () => {},
      onLocate: () => {},
      revealRequest: null,
      onDelete: () => {},
    }
    const { rerender } = render(
      <AnnotationList {...listProps} annotations={[floodingCorner]} hiddenNoteCount={3} />,
    )
    expect(screen.getByText('3 other notes hidden in this view')).toBeInTheDocument()

    rerender(<AnnotationList {...listProps} annotations={[]} hiddenNoteCount={1} />)
    expect(screen.getByText('No notes in this view.')).toBeInTheDocument()
    expect(screen.getByText('1 other note hidden in this view')).toBeInTheDocument()

    rerender(<AnnotationList {...listProps} annotations={[]} />)
    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
  })

  describe('"More in panel"', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('highlights the note, keeps it open and scrolls it to the middle of the panel', () => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      const [revealedNote] = seedAnnotations
      if (!revealedNote) throw new Error('No seeds')
      const listProps = {
        annotations: seedAnnotations,
        imageOnScreenSceneId: novemberSceneId,
        selectedAnnotationId: revealedNote.id,
        onToggle: () => {},
        onLocate: () => {},
        onDelete: () => {},
      }
      const { rerender } = render(<AnnotationList {...listProps} revealRequest={null} />)
      expect(scrollIntoView).not.toHaveBeenCalled()

      rerender(
        <AnnotationList
          {...listProps}
          revealRequest={{ annotationId: revealedNote.id, nonce: 1 }}
        />,
      )

      const revealedRow = screen.getByRole('button', { name: new RegExp(revealedNote.title) })
      expect(revealedRow).toHaveAttribute('aria-expanded', 'true')
      expect(revealedRow).toHaveAttribute('aria-current', 'true')
      expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }))
    })
  })
})
