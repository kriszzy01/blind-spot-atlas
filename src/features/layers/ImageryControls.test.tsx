import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import { selectionReasonExplanations, selectionReasonLabels } from '@/features/layers/scene-format'
import { sceneManifest } from '@/features/layers/scene-manifest'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

describe('Imagery controls', () => {
  beforeEach(() => {
    useLayerUiStore.setState({ openLayerDetails: {} })
  })

  it('lists every scene as a radio, with the default scene selected', async () => {
    renderRoute('/')

    const sceneRadios = within(
      await screen.findByRole('radiogroup', { name: 'Scene' }),
    ).getAllByRole('radio')
    expect(sceneRadios).toHaveLength(sceneManifest.sentinel2Scenes.length)
    expect(screen.getByRole('radiogroup', { name: 'Scene' })).toBeInTheDocument()
    expect(
      sceneRadios.filter((sceneRadio) => sceneRadio.getAttribute('aria-checked') === 'true'),
    ).toHaveLength(1)
  })

  it('explains on each card why that scene was picked', async () => {
    renderRoute('/')

    for (const scene of sceneManifest.sentinel2Scenes) {
      expect(
        await screen.findByText(selectionReasonExplanations[scene.selectionReason]),
      ).toBeInTheDocument()
      expect(screen.getByText(selectionReasonLabels[scene.selectionReason])).toBeInTheDocument()
    }
  })

  it('keeps how the scenes were picked one click away', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    const curationToggle = await screen.findByRole('button', { name: /passes were picked/ })
    expect(curationToggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText(/the median pass had/)).not.toBeVisible()

    await user.click(curationToggle)
    expect(curationToggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/the median pass had/)).toBeVisible()
  })

  it('expands the data card from the layer row', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    const toggle = await screen.findByRole('button', { name: 'Sentinel-2 true colour data card' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Cannot see')).toBeInTheDocument()
    expect(screen.getByText(/Copernicus Sentinel-2 Collection 1 Level-2A/)).toBeInTheDocument()
    const dataCard = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    if (!dataCard) throw new Error('Data card not found')
    expect(within(dataCard).queryByText('TODO: verify')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^STAC item/ })).toHaveAttribute(
      'href',
      expect.stringContaining('earth-search'),
    )
    // A numbered reference opens its source directly, in a new tab.
    const [stacItemReference] = screen.getAllByRole('link', {
      name: /^Source 2: STAC item .* \(opens in a new tab\)$/,
    })
    expect(stacItemReference).toHaveAttribute('href', expect.stringContaining('earth-search'))
    expect(stacItemReference).toHaveAttribute('target', '_blank')
    expect(screen.getByText(/curated, not random/)).toBeInTheDocument()
  })

  it('keeps the data card available when the layer is switched off', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    await user.click(await screen.findByRole('switch', { name: 'Sentinel-2 true colour' }))
    const toggle = screen.getByRole('button', { name: 'Sentinel-2 true colour data card' })
    await user.click(toggle)

    expect(screen.getByText('Cannot see')).toBeInTheDocument()
  })

  it('writes the chosen scene to the URL', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    const otherScene = sceneManifest.sentinel2Scenes.find(
      (scene) => scene.sceneId !== sceneManifest.defaultSceneId,
    )
    if (!otherScene) {
      return // A one-scene manifest has nothing to switch to.
    }

    const sceneRadios = within(
      await screen.findByRole('radiogroup', { name: 'Scene' }),
    ).getAllByRole('radio')
    const otherSceneIndex = sceneManifest.sentinel2Scenes.indexOf(otherScene)
    const otherSceneRadio = sceneRadios[otherSceneIndex]
    if (!otherSceneRadio) {
      throw new Error('Expected a radio for every scene')
    }
    await user.click(otherSceneRadio)

    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ scene: otherScene.sceneId }),
    )
    expect(otherSceneRadio).toHaveAttribute('aria-checked', 'true')
  })

  it('notes when zoomed past 10 m detail, and not when zoomed out', async () => {
    const pastDetailNote = /past Sentinel-2's finest detail/
    const zoomedIn = renderRoute('/?lng=13.4&lat=52.475&zoom=16')
    expect(await screen.findByText(pastDetailNote)).toBeInTheDocument()
    zoomedIn.unmount()

    renderRoute('/?lng=13.4&lat=52.475&zoom=11')
    await screen.findAllByRole('radio')
    expect(screen.queryByText(pastDetailNote)).not.toBeInTheDocument()
  })

  it('hides the scene picker and writes sentinel2=false when switched off', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')

    await user.click(await screen.findByRole('switch', { name: 'Sentinel-2 true colour' }))

    await waitFor(() => expect(router.state.location.search).toMatchObject({ sentinel2: false }))
    expect(screen.queryByRole('radiogroup', { name: 'Scene' })).not.toBeInTheDocument()
  })
})
