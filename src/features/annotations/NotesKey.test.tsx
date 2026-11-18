import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { annotationKindLabels } from '@/features/annotations/annotation-format'
import { annotationKinds } from '@/features/annotations/annotation-schema'
import { NotesKey } from '@/features/annotations/NotesKey'

describe('NotesKey', () => {
  it('names all four kinds and the two marker looks, never by colour alone', () => {
    render(<NotesKey />)

    for (const kind of annotationKinds) {
      expect(screen.getByText(annotationKindLabels[kind])).toBeInTheDocument()
    }
    expect(screen.getByText('Made on another image')).toBeInTheDocument()
    expect(screen.getByText('Roughly how big')).toBeInTheDocument()
    // Each kind's badge carries its icon (the non-colour cue).
    expect(document.querySelectorAll('li svg').length).toBeGreaterThanOrEqual(
      annotationKinds.length,
    )
  })
})
