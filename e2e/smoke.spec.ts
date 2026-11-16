import { expect, test } from '@playwright/test'
import { expectNoAccessibilityViolations } from './axe.ts'

test('app shell loads, navigates and has no axe violations', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('region', { name: 'Map' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Layers' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1, name: 'About and methodology' })).toBeVisible()
  await expectNoAccessibilityViolations(page)
})
