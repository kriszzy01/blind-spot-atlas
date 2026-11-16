import { expect, test } from '@playwright/test'
import { expectNoAccessibilityViolations } from './axe.ts'

test('app shell loads, navigates and has no axe violations', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('region', { name: 'Map', exact: true })).toBeVisible()
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Layers' })).toBeVisible()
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
