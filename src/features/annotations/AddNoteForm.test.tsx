import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AddNoteForm } from '@/features/annotations/AddNoteForm'

function renderForm(startsAsBlindSpot = false) {
  const handlers = { onMove: vi.fn(), onCancel: vi.fn(), onSave: vi.fn() }
  render(<AddNoteForm point={[13.4, 52.475]} startsAsBlindSpot={startsAsBlindSpot} {...handlers} />)
  return handlers
}

describe('AddNoteForm', () => {
  it('asks for the kind first, and says so if it is missing', async () => {
    const user = userEvent.setup()
    const handlers = renderForm()

    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save note' }))

    expect(await screen.findByText('Choose what kind of note this is.')).toBeInTheDocument()
    expect(handlers.onSave).not.toHaveBeenCalled()
  })

  it("shows the chosen kind's own field, and moves focus to the first error", async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByRole('radio', { name: /Situated knowledge/ }))
    expect(screen.getByLabelText('Your relationship to the place')).toBeInTheDocument()
    expect(screen.queryByLabelText('Method or source')).not.toBeInTheDocument()
    // Required fields are announced as required before anything goes wrong.
    const [kindGroup] = screen.getAllByRole('radiogroup')
    expect(kindGroup).toHaveAttribute('aria-required', 'true')
    for (const label of ['Your relationship to the place', 'Title', 'Note', 'Your name']) {
      expect(screen.getByLabelText(label)).toBeRequired()
    }

    await user.click(screen.getByRole('button', { name: 'Save note' }))

    // Validation is async (react-hook-form + Zod): wait for its result before checking it,
    // and re-query the field afterwards rather than holding a node from before the re-render.
    // Asserting straight after the click raced validation under a busy full-suite run.
    expect(await screen.findByText('Add your name.')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByLabelText('Your relationship to the place')).toHaveFocus(),
    )
    const relationshipField = screen.getByLabelText('Your relationship to the place')
    expect(relationshipField).toHaveAttribute('aria-invalid', 'true')
    expect(relationshipField).toHaveAccessibleDescription(/Say how you know this place/)
  })

  it('saves a complete note', async () => {
    const user = userEvent.setup()
    const handlers = renderForm()

    await user.click(screen.getByRole('radio', { name: /Speculation/ }))
    await user.click(screen.getByRole('radio', { name: 'A what-if' }))
    await user.type(screen.getByLabelText('Title'), 'What if it flooded?')
    await user.type(screen.getByLabelText('Note'), 'Would the satellites see it?')
    await user.click(screen.getByRole('radio', { name: 'About 50 m' }))
    await user.type(screen.getByLabelText('Your name'), 'Ada')
    await user.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(handlers.onSave).toHaveBeenCalledOnce())
    expect(handlers.onSave.mock.calls[0]?.[0]).toMatchObject({
      kind: 'speculation',
      framing: 'what-if',
      title: 'What if it flooded?',
      roughSize: 'about-50-m',
      creatorName: 'Ada',
    })
  })

  it('starts with the blind-spot box ticked when flagged from the map, and saves it', async () => {
    const user = userEvent.setup()
    const handlers = renderForm(true)

    await user.click(screen.getByRole('radio', { name: /Speculation/ }))
    expect(screen.getByRole('checkbox', { name: 'This is a blind spot' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'A question' }))
    await user.type(screen.getByLabelText('Title'), 'Who uses it at night?')
    await user.type(screen.getByLabelText('Note'), 'No image is from after dark.')
    await user.type(screen.getByLabelText('Your name'), 'Ada')
    await user.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(handlers.onSave).toHaveBeenCalledOnce())
    expect(handlers.onSave.mock.calls[0]?.[0]).toMatchObject({ isBlindSpot: true })
  })
})
