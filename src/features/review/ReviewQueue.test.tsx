import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderRoute } from '@/test/render-route'

describe('ReviewQueue', () => {
  it('groups the notes by status, says anyone can act here, and lists the open questions', async () => {
    renderRoute('/review')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Review queue' }),
    ).toBeInTheDocument()
    for (const status of ['Proposed', 'Under review', 'Contested', 'Accepted']) {
      expect(
        screen.getByRole('heading', { level: 2, name: new RegExp(`^${status}`) }),
      ).toBeInTheDocument()
    }
    expect(screen.getByText('In this demo, anyone can')).toBeInTheDocument()
    expect(screen.getByText('Should people be able to accept their own notes?')).toBeInTheDocument()
  })

  it('shows who contested the illustrative interpretation, and why', async () => {
    renderRoute('/review')
    const note = await screen.findByRole('article', {
      name: "Example: reading the meadow's colour as dry grass",
    })
    const thread = within(note).getByRole('list', { name: 'Review so far' })
    expect(thread).toHaveTextContent('Example: neighbour contested it')
    expect(thread).toHaveTextContent('The meadow was mown that week')
  })

  it('needs a reason to contest, then moves the note to Contested with the step in its thread', async () => {
    const user = userEvent.setup()
    renderRoute('/review')
    const note = await screen.findByRole('article', {
      name: 'Example: what happens on the field at night?',
    })
    await user.click(within(note).getByRole('button', { name: 'Contest' }))
    const form = within(note).getByRole('form', { name: /^Contest:/ })
    // The form opens with focus on the name.
    expect(within(form).getByRole('textbox', { name: 'Your name' })).toHaveFocus()
    expect(within(form).getByRole('textbox', { name: 'Your name' })).toBeRequired()
    expect(within(form).getByRole('textbox', { name: 'Why do you contest it?' })).toBeRequired()
    await user.type(within(form).getByRole('textbox', { name: 'Your name' }), 'Ana')
    await user.click(within(form).getByRole('button', { name: 'Contest' }))
    expect(await within(form).findByText('Say why you contest it.')).toBeInTheDocument()

    await user.type(
      within(form).getByRole('textbox', { name: 'Why do you contest it?' }),
      'It is lit and busy at night.',
    )
    await user.click(within(form).getByRole('button', { name: 'Contest' }))

    const contested = screen.getByRole('region', { name: /^Contested/ })
    const movedNote = await within(contested).findByRole('article', {
      name: 'Example: what happens on the field at night?',
    })
    expect(within(movedNote).getByRole('list', { name: 'Review so far' })).toHaveTextContent(
      'Ana contested it',
    )
  })
})
