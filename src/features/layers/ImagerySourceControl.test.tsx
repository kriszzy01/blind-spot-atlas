import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImagerySourceControl } from '@/features/layers/ImagerySourceControl'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { formatTimeGap } from '@/features/layers/scene-format'
import { findSentinel2Scene } from '@/features/layers/scene-manifest'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

describe('ImagerySourceControl', () => {
  it('offers Sentinel-2 at 10 m and Landsat at 30 m, one at a time', () => {
    render(<ImagerySourceControl value="sentinel2" onValueChange={() => {}} isLandsatAvailable />)

    const group = screen.getByRole('radiogroup', { name: 'Imagery sensor' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Sentinel-2, 10 m pixels/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Landsat, 30 m pixels/ })).not.toBeChecked()
  })

  it('disables Landsat and says why when the scene has no partner', () => {
    render(
      <ImagerySourceControl
        value="sentinel2"
        onValueChange={() => {}}
        isLandsatAvailable={false}
      />,
    )

    expect(screen.getByRole('radio', { name: /Landsat/ })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/No Landsat image within a month/)).toBeInTheDocument()
  })
})

describe('scene cards describe both halves of the pair', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('marks the half on the map, and states the Landsat gap and cloud honestly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ token: 'st=a&se=b&sig=c', 'msft:expiry': '2099-01-01T00:00:00Z' }),
      ),
    )
    const defaultScene = findSentinel2Scene(undefined)
    const partner = findLandsatPartner(defaultScene.sceneId)
    if (!partner) {
      return // No partner for the default scene in this manifest: nothing to compare.
    }
    renderRoute('/?imagery=landsat')

    const selectedCard = (
      await within(await screen.findByRole('radiogroup', { name: 'Scene' })).findAllByRole('radio')
    ).find((card) => card.getAttribute('aria-checked') === 'true')
    if (!selectedCard) {
      throw new Error('Expected a selected scene card')
    }

    const gapText = formatTimeGap(partner.pairing.gapDays)
    const cloudText = `${Math.round(partner.scene.areaCover.cloudPercent)}% cloud`
    expect(selectedCard).toHaveTextContent(gapText)
    expect(selectedCard).toHaveTextContent(cloudText)
    // The "on map" label sits on the Landsat row, not the Sentinel-2 one.
    const onMapLabel = within(selectedCard).getByText('on map')
    expect(onMapLabel.parentElement).toHaveTextContent(gapText)
  })
})

describe('switching to Landsat on the map route', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('writes imagery=landsat, relabels the legend and requests an access token', async () => {
    const fetchToken = vi.fn(async () =>
      Response.json({ token: 'st=a&se=b&sig=c', 'msft:expiry': '2099-01-01T00:00:00Z' }),
    )
    vi.stubGlobal('fetch', fetchToken)
    const user = userEvent.setup()
    const { router } = renderRoute('/')

    await user.click(await screen.findByRole('radio', { name: /Landsat, 30 m pixels/ }))

    await waitFor(() => expect(router.state.location.search).toMatchObject({ imagery: 'landsat' }))
    // Both the legend entry and the layer row now name the active sensor.
    expect(await screen.findAllByText('Landsat true colour')).toHaveLength(2)
    expect(
      screen.getByRole('button', { name: 'Landsat true colour data card' }),
    ).toBeInTheDocument()
    expect(screen.getByText('30 m pixels · USGS')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetchToken).toHaveBeenCalledWith(
        expect.stringContaining('/api/sas/v1/token/landsat-c2-l2'),
        expect.anything(),
      ),
    )
  })
})
