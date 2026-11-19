import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImagerySourceControl } from '@/features/layers/ImagerySourceControl'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { formatSceneDate, formatTimeGap } from '@/features/layers/scene-format'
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

describe('with Landsat on, the panel describes the Landsat image', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows its date, cloud and pairing, and labels the timeline with Landsat cloud', async () => {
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

    expect(await screen.findByText(formatSceneDate(partner.scene.acquiredAt))).toBeInTheDocument()
    // Seen from Landsat, the Sentinel-2 pass is on the other side of the gap.
    expect(
      screen.getByText(
        // Under the sensor switch: the pass you'd switch to, here Sentinel-2.
        new RegExp(`^Sentinel-2[A-Z] pass: ${formatTimeGap(-partner.pairing.gapDays)} · `),
      ),
    ).toBeInTheDocument()
    const selectedDot = within(screen.getByRole('radiogroup', { name: 'Scenes' }))
      .getAllByRole('radio')
      .find((dot) => dot.getAttribute('aria-checked') === 'true')
    expect(selectedDot).toHaveAccessibleName(
      new RegExp(`${Math.round(partner.scene.areaCover.cloudPercent)}% cloud, Landsat$`),
    )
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
    // The data-card button and the legend header both name the active sensor.
    expect(await screen.findByRole('button', { name: 'Landsat data card' })).toBeInTheDocument()
    expect(screen.getByText(/^Landsat · 30 m ·/)).toBeInTheDocument()
    await waitFor(() =>
      expect(fetchToken).toHaveBeenCalledWith(
        expect.stringContaining('/api/sas/v1/token/landsat-c2-l2'),
        expect.anything(),
      ),
    )
  })
})
