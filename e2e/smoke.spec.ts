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
