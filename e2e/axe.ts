import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Fails the test if axe finds WCAG 2.2 AA violations on the current page. */
export async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const axeResults = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze()
  const violationSummaries = axeResults.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} → ${violation.nodes
        .map((violatingNode) => violatingNode.target.join(' '))
        .join(', ')}`,
  )
  expect(violationSummaries).toEqual([])
}
