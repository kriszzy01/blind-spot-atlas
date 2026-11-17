import { expect, test } from '@playwright/test'
import { expectNoAccessibilityViolations } from './axe.ts'

test('app shell loads, navigates and has no axe violations', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('region', { name: 'Map', exact: true })).toBeVisible()
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Map panel' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1, name: 'About and methodology' })).toBeVisible()
  await expectNoAccessibilityViolations(page)
})

test('map camera is read from and written to the URL', async ({ page }) => {
  await page.goto('/?lng=13.4&lat=52.475&zoom=14')
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible()

  await page.getByRole('button', { name: 'Zoom in' }).click()

  await expect(page).toHaveURL(/zoom=15\b/)
  await expect(page).toHaveURL(/lng=13\.4\b/)
})

test('Sentinel-2 scene picker and switch update the URL, keyboard included', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (pageError) => pageErrors.push(pageError.message))
  await page.goto('/?lng=13.4&lat=52.475&zoom=14')

  // The map announces that imagery is loading (it clears once the tiles in view arrive).
  await expect(
    page.getByRole('region', { name: 'Map', exact: true }).getByRole('status'),
  ).toContainText('Loading satellite imagery')

  const sceneRadios = page.getByRole('radiogroup', { name: 'Scene' }).getByRole('radio')
  await expect(sceneRadios.first()).toBeChecked()

  // Arrow keys move between scene cards, as in any radio group.
  await sceneRadios.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(sceneRadios.nth(1)).toBeChecked()
  await expect(page).toHaveURL(/scene=/)
  await expect(page).toHaveURL(/zoom=14\b/) // other view params survive

  await page.getByRole('switch', { name: 'Sentinel-2 true colour' }).click()
  await expect(page).toHaveURL(/sentinel2=false/)
  await expect(page.getByRole('radiogroup', { name: 'Scene' })).toBeHidden()

  expect(pageErrors).toEqual([])
})

test('layer panel is a bottom sheet on phones and a plain aside from tablet up', async ({
  page,
}) => {
  await page.goto('/')
  const panel = page.getByRole('complementary', { name: 'Map panel' })
  await expect(panel).toBeVisible()

  const handle = page.getByRole('button', { name: 'Map panel' })
  const isPhone = (page.viewportSize()?.width ?? 1024) < 768
  if (!isPhone) {
    await expect(handle).toBeHidden()
    return
  }

  await expect(handle).toBeVisible()
  const boxBefore = await panel.boundingBox()
  expect(boxBefore).not.toBeNull()
  await handle.click() // half → full; the sheet animates, so poll instead of reading once
  await expect
    .poll(async () => (await panel.boundingBox())?.y ?? Number.POSITIVE_INFINITY)
    .toBeLessThan(boxBefore?.y ?? 0)

  // Keyboard: Enter on the handle cycles too (full → collapsed), and the hidden body
  // leaves the tab order.
  await handle.focus()
  await page.keyboard.press('Enter')
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Tab')
  await expect(page.locator('aside button[role="switch"], aside [role="switch"]')).not.toBeFocused()
  await handle.focus()

  // Dragging: the sheet follows the finger 1:1 (it used to move about 3×).
  await page.keyboard.press('Enter') // collapsed → half
  await page.waitForTimeout(400)
  const restingTop = (await panel.boundingBox())?.y ?? 0
  const handleBox = await handle.boundingBox()
  if (!handleBox) {
    throw new Error('Handle has no box')
  }
  const handleCenterX = handleBox.x + handleBox.width / 2
  const handleCenterY = handleBox.y + handleBox.height / 2
  await page.mouse.move(handleCenterX, handleCenterY)
  await page.mouse.down()
  await page.mouse.move(handleCenterX, handleCenterY + 100, { steps: 5 })
  const draggedTop = (await panel.boundingBox())?.y ?? 0
  await page.mouse.up()
  expect(draggedTop - restingTop).toBeGreaterThan(90)
  expect(draggedTop - restingTop).toBeLessThan(110)
})

test('imagery control flips the same view from Sentinel-2 (10 m) to Landsat (30 m)', async ({
  page,
}) => {
  // Stub the token so the test never depends on Planetary Computer being reachable.
  await page.route('**/api/sas/v1/token/**', (route) =>
    route.fulfill({ json: { token: 'st=a&se=b&sig=c', 'msft:expiry': '2099-01-01T00:00:00Z' } }),
  )
  await page.goto('/?lng=13.4045&lat=52.4735&zoom=14.5')

  const landsatOption = page.getByRole('radio', { name: 'Landsat, 30 m pixels' })
  await landsatOption.click()

  await expect(landsatOption).toBeChecked()
  await expect(page).toHaveURL(/imagery=landsat/)
  await expect(page).toHaveURL(/zoom=14\.5\b/) // same view, different sensor
  await expect(page.getByText(/past Landsat's finest detail/)).toBeVisible()
})

test('notes read in place and fly only when asked', async ({ page }) => {
  await page.goto('/?lng=13.4&lat=52.475&zoom=12')

  await page.getByRole('tab', { name: /Notes/ }).click()
  const noteRow = page
    .getByRole('button', { name: /Example: a low-cost air sensor at the field/ })
    .first()
  await noteRow.click()

  // Reading expands in place: the camera and URL do not move.
  await expect(noteRow).toHaveAttribute('aria-expanded', 'true')
  await expect(page).toHaveURL(/zoom=12\b/)

  // "Show on map" flies to the note's stored view.
  await page.getByRole('button', { name: 'Show on map' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('zoom')).not.toBe('12')
})
