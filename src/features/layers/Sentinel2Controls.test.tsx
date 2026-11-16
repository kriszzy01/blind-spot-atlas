import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { sceneManifest } from '@/features/layers/scene-manifest'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

describe('Sentinel-2 controls', () => {
  it('lists every scene as a radio, with the default scene selected', async () => {
    renderRoute('/')

    const sceneRadios = await screen.findAllByRole('radio')
    expect(sceneRadios).toHaveLength(sceneManifest.sentinel2Scenes.length)
    expect(screen.getByRole('radiogroup', { name: 'Scene' })).toBeInTheDocument()
    expect(
      sceneRadios.filter((sceneRadio) => sceneRadio.getAttribute('aria-checked') === 'true'),
    ).toHaveLength(1)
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

    const sceneRadios = await screen.findAllByRole('radio')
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
