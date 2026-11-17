import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AnnotationPopup } from '@/features/annotations/AnnotationPopup'
import type { Annotation } from '@/features/annotations/annotation-schema'
import { seedAnnotations } from '@/features/annotations/annotation-store'

function findGardenNote(): Annotation {
  const note = seedAnnotations.find((annotation) => annotation.title.includes('Allmende-Kontor'))
  if (!note) throw new Error('No garden seed')
  return note
}
const gardenNote = findGardenNote()
const markerAnchor = {
  getBoundingClientRect: () => DOMRect.fromRect({ x: 200, y: 200, width: 0, height: 0 }),
}

function renderPopup(isStale = false) {
  const handlers = { onClose: vi.fn(), onLocate: vi.fn(), onMoreInPanel: vi.fn() }
  render(
    <AnnotationPopup
      annotation={gardenNote}
      isStale={isStale}
      anchor={markerAnchor}
      finalFocus={createRef<HTMLElement>()}
      {...handlers}
    />,
  )
  return handlers
}

describe('AnnotationPopup', () => {
  it('names the note, its kind and that it is illustrative', async () => {
    renderPopup(true)

    const popup = await screen.findByRole('dialog', { name: gardenNote.title })
    expect(popup).toHaveTextContent('Situated knowledge')
    expect(popup).toHaveTextContent('Illustrative example')
    expect(popup).toHaveTextContent(/made on the .* image/)
  })

  it('offers both next steps and closes on Escape or its button', async () => {
    const user = userEvent.setup()
    const handlers = renderPopup()
    await screen.findByRole('dialog')

    await user.click(screen.getByRole('button', { name: 'Show on map' }))
    await user.click(screen.getByRole('button', { name: 'More in panel' }))
    await user.click(screen.getByRole('button', { name: 'Close note' }))
    await user.keyboard('{Escape}')

    expect(handlers.onLocate).toHaveBeenCalledOnce()
    expect(handlers.onMoreInPanel).toHaveBeenCalledOnce()
    expect(handlers.onClose).toHaveBeenCalledTimes(2)
  })
})
