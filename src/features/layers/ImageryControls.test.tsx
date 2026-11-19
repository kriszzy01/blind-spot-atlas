import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findLandsatPartner } from '@/features/layers/landsat-manifest'
import { useLayerUiStore } from '@/features/layers/layer-ui-store'
import {
  describeAreaCover,
  describeImageAge,
  formatPlatform,
  formatSceneDate,
  formatSceneDayMonth,
  formatTimeGap,
  selectionReasonExplanations,
  selectionReasonLabels,
} from '@/features/layers/scene-format'
import { findSentinel2Scene, sceneManifest } from '@/features/layers/scene-manifest'
import { renderRoute } from '@/test/render-route'

vi.mock('@/features/map/MapView', () => import('@/test/fake-map-view'))

/** Testing Library reads non-breaking spaces as plain ones, so expected text must match. */
const asRendered = (text: string) => text.replace(/\u00a0/g, ' ')

describe('Imagery controls', () => {
  beforeEach(() => {
    useLayerUiStore.setState({ openLayerDetails: {} })
  })

  it('puts every scene on the timeline as a radio, with the default scene selected', async () => {
    renderRoute('/')

    const sceneRadios = within(
      await screen.findByRole('radiogroup', { name: 'Scenes' }),
    ).getAllByRole('radio')
    expect(sceneRadios).toHaveLength(sceneManifest.sentinel2Scenes.length)
    expect(
      sceneRadios.filter((sceneRadio) => sceneRadio.getAttribute('aria-checked') === 'true'),
    ).toHaveLength(1)
  })

  it('says in Now viewing why the scene on the map was picked', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const defaultScene = findSentinel2Scene(undefined)

    expect(
      await screen.findByText(
        asRendered(selectionReasonExplanations[defaultScene.selectionReason]),
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(selectionReasonLabels[defaultScene.selectionReason]),
    ).toBeInTheDocument()

    const otherScene = sceneManifest.sentinel2Scenes.find(
      (scene) => scene.selectionReason !== defaultScene.selectionReason,
    )
    if (!otherScene) return
    await user.click(
      screen.getByRole('radio', { name: new RegExp(`^${formatSceneDate(otherScene.acquiredAt)}`) }),
    )
    expect(
      await screen.findByText(asRendered(selectionReasonExplanations[otherScene.selectionReason])),
    ).toBeInTheDocument()
  })

  it('keeps the bars on a clear scene, and says the band measured it clear', async () => {
    const clearScene = sceneManifest.sentinel2Scenes.find(
      (scene) =>
        Math.round(scene.areaCover.cloudPercent) === 0 &&
        Math.round(scene.areaCover.shadowPercent) === 0,
    )
    if (!clearScene) throw new Error('The manifest should include a clear scene')
    renderRoute(`/?scene=${clearScene.sceneId}`)

    expect(
      await screen.findByText('Quality band found no cloud or shadow here.'),
    ).toBeInTheDocument()
    // The bars stay, at 0%, so clear and cloudy scenes compare at a glance.
    expect(screen.getByText('0% certain · 0% possible')).toBeInTheDocument()
    expect(screen.queryByText("From the scene's quality band.")).not.toBeInTheDocument()
  })

  it('steps to the previous and next scene from Now viewing, disabled at the ends', async () => {
    const user = userEvent.setup()
    const scenesInDateOrder = [...sceneManifest.sentinel2Scenes].sort(
      (first, second) => Date.parse(first.acquiredAt) - Date.parse(second.acquiredAt),
    )
    const [firstScene, secondScene] = scenesInDateOrder
    if (!firstScene || !secondScene) return
    const { router } = renderRoute(`/?scene=${firstScene.sceneId}`)

    expect(await screen.findByRole('button', { name: 'No earlier scene' })).toBeDisabled()
    await user.click(
      screen.getByRole('button', {
        name: `Next scene, ${formatSceneDate(secondScene.acquiredAt)}`,
      }),
    )
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ scene: secondScene.sceneId }),
    )
    expect(
      await screen.findByRole('button', {
        name: `Previous scene, ${formatSceneDate(firstScene.acquiredAt)}`,
      }),
    ).toBeEnabled()
  })

  it('shows the paired Landsat pass under the sensor switch, not in Now viewing', async () => {
    const defaultScene = findSentinel2Scene(undefined)
    const partner = findLandsatPartner(defaultScene.sceneId)
    if (!partner) return
    renderRoute('/')

    expect(
      await screen.findByText(
        `${formatPlatform(partner.scene.platform)} pass: ${formatTimeGap(partner.pairing.gapDays)} · ${describeAreaCover(partner.scene.areaCover, 'landsat')}`,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/^Paired /)).not.toBeInTheDocument()
  })

  it('shows the age of the image on the map in Now viewing', async () => {
    renderRoute('/')
    const defaultScene = findSentinel2Scene(undefined)

    // The legend header shows it too; this checks the panel's own.
    const panel = await screen.findByRole('complementary', { name: 'Map panel' })
    expect(
      // Starts with the age; a stale one also carries hidden text ("…, older than 30 days").
      within(panel).getByText(new RegExp(`^${describeImageAge(defaultScene.acquiredAt).label}`)),
    ).toBeInTheDocument()
  })

  it('picks a scene from its date label too, not only its dot', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    const otherScene = sceneManifest.sentinel2Scenes.find(
      (scene) => scene.sceneId !== sceneManifest.defaultSceneId,
    )
    if (!otherScene) return

    const scenes = await screen.findByRole('radiogroup', { name: 'Scenes' })
    await user.click(within(scenes).getByText(formatSceneDayMonth(otherScene.acquiredAt)))

    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ scene: otherScene.sceneId }),
    )
  })

  it('ends the Layers tab with a link to the sources and method on About', async () => {
    renderRoute('/')

    expect(await screen.findByRole('link', { name: 'Sources and method' })).toHaveAttribute(
      'href',
      '/about#sources-and-method',
    )
  })

  it('states the real curation numbers in the Scenes heading and the median cloud below', async () => {
    renderRoute('/')

    expect(
      await screen.findByRole('heading', {
        name: new RegExp(
          `^Scenes\\s*·\\s*${sceneManifest.sentinel2Scenes.length} of ${sceneManifest.scenesCoveringArea} passes$`,
        ),
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        new RegExp(`median pass had ${Math.round(sceneManifest.medianAreaCloudPercent)}% cloud`),
      ),
    ).toBeVisible()
  })

  it('expands the data card from the button beside the sensor switch', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    const toggle = await screen.findByRole('button', { name: 'Sentinel-2 data card' })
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

  it('keeps the data card available when imagery is switched off', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    await user.click(await screen.findByRole('switch', { name: 'Imagery' }))
    const toggle = screen.getByRole('button', { name: 'Sentinel-2 data card' })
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

    const otherSceneRadio = within(
      await screen.findByRole('radiogroup', { name: 'Scenes' }),
    ).getByRole('radio', { name: new RegExp(`^${formatSceneDate(otherScene.acquiredAt)}`) })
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

  it('writes sentinel2=false when switched off, says so and keeps the timeline', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')

    await user.click(await screen.findByRole('switch', { name: 'Imagery' }))

    await waitFor(() => expect(router.state.location.search).toMatchObject({ sentinel2: false }))
    expect(screen.getByText('Imagery is off.')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Scenes' })).toBeInTheDocument()
  })
})
