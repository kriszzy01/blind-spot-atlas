import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { AnnotationList } from '@/features/annotations/AnnotationList'
import { seedAnnotations } from '@/features/annotations/annotation-store'

const novemberSceneId = 'S2A_T33UUU_20261115T101213_L2A'

/** The list with real toggle state, as the route wires it. */
function AnnotationListHarness({ imageOnScreenSceneId }: { imageOnScreenSceneId: string | null }) {
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  return (
    <AnnotationList
      annotations={seedAnnotations}
      imageOnScreenSceneId={imageOnScreenSceneId}
      selectedAnnotationId={selectedAnnotationId}
      onToggle={(annotationId) =>
        setSelectedAnnotationId((current) => (current === annotationId ? null : annotationId))
      }
    />
  )
}

describe('AnnotationList', () => {
  it('says the seeds are invented and lists every note with its kind', () => {
    render(<AnnotationListHarness imageOnScreenSceneId={novemberSceneId} />)

    expect(screen.getByText(/invented examples at real places/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(seedAnnotations.length)
    expect(screen.getAllByText('Speculation')).toHaveLength(2)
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
    render(<AnnotationListHarness imageOnScreenSceneId={novemberSceneId} />)

    const gardenNote = screen.getByRole('button', { name: /Allmende-Kontor community garden/ })
    await user.click(gardenNote)

    expect(gardenNote).toHaveAttribute('aria-expanded', 'true')
    const details = document.getElementById(gardenNote.getAttribute('aria-controls') ?? '')
    if (!details) throw new Error('Note details not found')
    expect(details).toBeVisible()
    expect(within(details).getByText('Relationship to the place')).toBeInTheDocument()
    expect(within(details).getByText('Written')).toBeInTheDocument()
    expect(within(details).getByText('Image')).toBeInTheDocument()
    expect(within(details).getByText('TODO: verify')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: /OpenStreetMap/ })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/way/332251381',
    )

    await user.click(gardenNote)
    expect(gardenNote).toHaveAttribute('aria-expanded', 'false')
  })
})
