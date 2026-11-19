import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { gbifManifest } from '@/features/layers/gbif-records'
import type { GbifCell, GbifWindow } from '@/features/layers/gbif-records-schema'
import { RecordSquarePopup } from '@/features/layers/RecordSquarePopup'

const squareAnchor = {
  getBoundingClientRect: () => DOMRect.fromRect({ x: 200, y: 200, width: 0, height: 0 }),
}
const cell: GbifCell = {
  column: 0,
  row: 0,
  recordCount: 7,
  preciseRecordCount: 5,
  topSpecies: [
    ['Turdus merula', 3],
    ['Parus major', 1],
  ],
  otherSpeciesCount: 2,
  unidentifiedCount: 1,
  recordCountByDatasetKey: {},
}
const window: GbifWindow = {
  sceneId: 'august',
  firstDay: '2026-07-24',
  lastDay: '2026-08-23',
  recordCount: 7,
  preciseRecordCount: 5,
  unknownUncertaintyCount: 0,
  cells: [cell],
  recordCountByDatasetKey: {},
  recordCountByLicence: { CC0_1_0: 0, CC_BY_4_0: 7, CC_BY_NC_4_0: 0, other: 0 },
}

function renderPopup() {
  const handlers = { onClose: vi.fn(), onZoomToSquare: vi.fn(), onMoreInPanel: vi.fn() }
  render(
    <RecordSquarePopup
      cell={cell}
      window={window}
      manifest={gbifManifest}
      anchor={squareAnchor}
      finalFocus={createRef<HTMLElement>()}
      {...handlers}
    />,
  )
  return handlers
}

describe('RecordSquarePopup', () => {
  it('lists what people recorded here, never what was found, and ends on absence', async () => {
    renderPopup()
    const popup = await screen.findByRole('dialog', { name: '7 records in this square' })
    expect(popup).toHaveTextContent('Recorded here by people')
    expect(popup).toHaveTextContent('Turdus merula3')
    expect(popup).toHaveTextContent('+ 2 more species')
    expect(popup).toHaveTextContent('1 record not identified to species')
    expect(popup).toHaveTextContent('5 of 7 give a location within 100 m')
    expect(popup).toHaveTextContent("No record doesn't mean absent: it means nobody logged it.")
    expect(popup).not.toHaveTextContent(/found here/i)
  })

  it('zooms to the square, opens the panel and closes on request', async () => {
    const user = userEvent.setup()
    const handlers = renderPopup()
    await user.click(await screen.findByRole('button', { name: 'Zoom to square' }))
    expect(handlers.onZoomToSquare).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'More in panel' }))
    expect(handlers.onMoreInPanel).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Close square' }))
    expect(handlers.onClose).toHaveBeenCalled()
  })
})
