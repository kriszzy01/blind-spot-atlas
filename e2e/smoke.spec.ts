import { expect, type Locator, type Page, test } from '@playwright/test'
import { expectNoAccessibilityViolations } from './axe.ts'

/** On phones the panel is a bottom sheet that starts lowered: raise it before using it. */
async function raiseSheetOnPhones(page: Page) {
  if ((page.viewportSize()?.width ?? 1024) < 768) {
    await page.getByRole('button', { name: 'Map panel' }).click()
  }
}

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

test('the review queue groups notes by status, takes a step and has no axe violations', async ({
  page,
}) => {
  await page.goto('/review')
  await expect(page.getByRole('heading', { level: 1, name: 'Review queue' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /^Contested/ })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  const note = page.getByRole('article', { name: 'Example: what happens on the field at night?' })
  await note.getByRole('button', { name: 'Reply' }).click()
  await note.getByRole('textbox', { name: 'Your name' }).fill('Ana')
  await note.getByRole('textbox', { name: 'Your reply' }).fill('Worth asking the night walkers.')
  await note.getByRole('button', { name: 'Reply' }).click()
  await expect(note.getByRole('list', { name: 'Review so far' })).toContainText('Ana replied')
  await expect(note.getByRole('status')).toContainText('Reply saved on this device.')
  await expectNoAccessibilityViolations(page)
})

test("the map's credit links are underlined and pass axe once the credits have loaded", async ({
  page,
}) => {
  await page.goto('/?gbif=true&airQuality=true')
  // The basemap's credit arrives with its style; the data credits once the layers are on.
  const creditLink = page.locator('.maplibregl-ctrl-attrib a').first()
  await expect(creditLink).toBeAttached({ timeout: 20_000 })
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('GBIF.org')
  await expect(creditLink).toHaveCSS('text-decoration-line', 'underline')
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
  await raiseSheetOnPhones(page)

  // The map announces that imagery is loading (it clears once the tiles in view arrive).
  await expect(
    page.getByRole('region', { name: 'Map', exact: true }).getByRole('status'),
  ).toContainText('Loading satellite imagery')

  // Timeline dots run in date order; the default (most recent) scene is the last one.
  const sceneRadios = page.getByRole('radiogroup', { name: 'Scenes' }).getByRole('radio')
  await expect(sceneRadios.last()).toBeChecked()

  // Arrow keys move along the timeline, as in any radio group.
  await sceneRadios.last().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(sceneRadios.nth(-2)).toBeChecked()
  await expect(page).toHaveURL(/scene=/)
  await expect(page).toHaveURL(/zoom=14\b/) // other view params survive

  // Imagery off: Now viewing says so, and the timeline stays usable.
  await page.getByRole('switch', { name: 'Imagery' }).click()
  await expect(page).toHaveURL(/sentinel2=false/)
  await expect(page.getByText('Imagery is off.')).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Scenes' })).toBeVisible()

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
  // Starts lowered, so the map (and the whole study area) comes first.
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  const boxBefore = await panel.boundingBox()
  expect(boxBefore).not.toBeNull()
  await handle.click() // collapsed → half; the sheet animates, so poll instead of reading once
  await expect
    .poll(async () => (await panel.boundingBox())?.y ?? Number.POSITIVE_INFINITY)
    .toBeLessThan(boxBefore?.y ?? 0)

  // Keyboard: Enter on the handle cycles too (half → full → collapsed), and the hidden body
  // leaves the tab order.
  await handle.focus()
  await page.keyboard.press('Enter')
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Enter')
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Tab')
  await expect(page.locator('aside [role="switch"]:focus')).toHaveCount(0)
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
  await raiseSheetOnPhones(page)

  const landsatOption = page.getByRole('radio', { name: 'Landsat, 30 m pixels' })
  await landsatOption.click()

  await expect(landsatOption).toBeChecked()
  await expect(page).toHaveURL(/imagery=landsat/)
  await expect(page).toHaveURL(/zoom=14\.5\b/) // same view, different sensor
  await expect(page.getByText(/past Landsat's finest detail/)).toBeVisible()
})

test('air-quality stations switch on, list every station and pass axe', async ({ page }) => {
  await page.goto('/')
  await raiseSheetOnPhones(page)

  await page.getByRole('switch', { name: 'Air-quality stations' }).click()
  await expect(page).toHaveURL(/airQuality=true/)
  // Phones start with the legend closed.
  const legendButton = page.getByRole('button', { name: 'Map legend' })
  if ((await legendButton.getAttribute('aria-expanded')) === 'false') await legendButton.click()
  await expect(page.getByRole('region', { name: 'Map legend' })).toContainText('Assumed 1 km reach')

  await page.getByRole('button', { name: 'Air-quality stations data card' }).click()
  const stationList = page.getByRole('region', { name: 'Stations, nearest first' })
  await expect(stationList.getByRole('listitem').first()).toBeVisible()
  // Let the button's hover tooltip close first: mid-fade, axe reads its contrast as too low.
  await page.mouse.move(0, 0)
  await expect(page.locator('[data-slot="tooltip-content"]')).toHaveCount(0)
  await expectNoAccessibilityViolations(page)
})

test('notes read in place and fly only when asked', async ({ page }) => {
  await page.goto('/?lng=13.4&lat=52.475&zoom=12')
  await raiseSheetOnPhones(page)

  await page.getByRole('tab', { name: /Notes/ }).click()
  const noteRow = page.getByRole('button', { name: /Example: soil moisture after rain/ }).first()
  await noteRow.click()

  // Reading expands in place: the camera and URL do not move.
  await expect(noteRow).toHaveAttribute('aria-expanded', 'true')
  await expect(page).toHaveURL(/zoom=12\b/)

  // "Show on map" flies to the note's stored view.
  await page.getByRole('button', { name: 'Show on map' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('zoom')).not.toBe('12')
})

test('adds a note with the crosshair, then deletes it', async ({ page }) => {
  await page.goto('/?lng=13.4&lat=52.475&zoom=14&sentinel2=false')
  await raiseSheetOnPhones(page)

  await page.getByRole('tab', { name: /Notes/ }).click()
  // The Notes tab's button (the map has its own "Add a note" too; both start the same flow).
  await page
    .getByRole('complementary', { name: 'Map panel' })
    .getByRole('button', { name: 'Add a note' })
    .click()
  await page.getByRole('button', { name: 'Place here' }).click()

  const form = page.getByRole('form', { name: 'Add a note' })
  await form.getByRole('radio', { name: /Situated knowledge/ }).click()
  await form.getByLabel('Your relationship to the place').fill('I walk here every day')
  await form.getByLabel('Title').fill('Puddles by the path')
  await form.getByLabel('Note').fill('After rain the path floods for a day.')
  await form.getByLabel('Your name').fill('Test walker')
  await form.getByRole('button', { name: 'Save note' }).click()

  await expect(page.getByText('Note saved on this device.')).toBeVisible()
  const noteRow = page.getByRole('button', { name: /Puddles by the path/ })
  await expect(noteRow).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText(/by Test walker/)).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete note' }).click()
  await expect(page.getByText('Note deleted.')).toBeVisible()
  await expect(noteRow).toHaveCount(0)
})

test('the map right-click menu starts a note at that spot', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use a long press; covered by the crosshair path.')
  await page.goto('/?lng=13.4&lat=52.475&zoom=14&sentinel2=false')

  await page.locator('canvas.maplibregl-canvas').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Add a note here' }).click()

  await expect(page.getByRole('form', { name: 'Add a note' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /Notes/ })).toHaveAttribute('aria-selected', 'true')
})

test('the map right-click menu starts a proposal to observe', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use a long press; covered by the crosshair path.')
  await page.goto('/?lng=13.4&lat=52.475&zoom=14&sentinel2=false')

  await page.locator('canvas.maplibregl-canvas').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Propose an observation here' }).click()

  const form = page.getByRole('form', { name: 'Add a note' })
  await expect(form.getByRole('radio', { name: 'A proposal to observe' })).toBeChecked()
  await expect(form.getByLabel('How could it be observed?')).toBeVisible()
  await expectNoAccessibilityViolations(page)
})

test('a deleted example note stays gone after a refresh', async ({ page }) => {
  await page.goto('/?lng=13.4&lat=52.475&zoom=14&sentinel2=false')
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Map panel' }).click()
  }
  await page.getByRole('tab', { name: /Notes/ }).click()
  const seedRow = page.getByRole('button', { name: /Example: soil moisture after rain/ })
  await seedRow.click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete note' }).click()
  await expect(seedRow).toHaveCount(0)

  await page.reload()
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Map panel' }).click()
  }
  await page.getByRole('tab', { name: /Notes/ }).click()
  await expect(page.getByRole('button', { name: /Example: water collects/ })).toBeVisible()
  await expect(seedRow).toHaveCount(0)
})

test('flags a blind spot from the map menu, then downloads the notes as W3C annotations', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones use a long press; covered by the form unit test.')
  await page.goto('/?lng=13.4&lat=52.475&zoom=14&sentinel2=false')

  await page
    .locator('canvas.maplibregl-canvas')
    .click({ button: 'right', position: { x: 300, y: 400 } })
  await page.getByRole('menuitem', { name: 'Flag a blind spot here' }).click()

  const form = page.getByRole('form', { name: 'Add a note' })
  // The rest of the form appears once a kind is chosen.
  await form.getByRole('radio', { name: /Situated knowledge/ }).click()
  await expect(form.getByRole('checkbox', { name: 'This is a blind spot' })).toBeChecked()
  await form.getByLabel('Your relationship to the place').fill('I cycle past daily')
  await form.getByLabel('Title').fill('Fog sits here at dawn')
  await form.getByLabel('Note', { exact: true }).fill('Every image is from mid-morning.')
  await form.getByLabel('Your name').fill('Test cyclist')
  await form.getByRole('button', { name: 'Save note' }).click()

  const savedRow = page.getByRole('button', { name: /Fog sits here at dawn/ })
  await expect(savedRow).toContainText('Blind spot')
  await expectNoAccessibilityViolations(page)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download notes' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^blind-spot-atlas-notes-\d{4}-\d{2}-\d{2}\.jsonld$/)
  const downloadPath = await download.path()
  const { readFile } = await import('node:fs/promises')
  const collection = JSON.parse(await readFile(downloadPath, 'utf8'))
  expect(collection.type).toBe('AnnotationCollection')
  expect(collection['@context'][0]).toBe('http://www.w3.org/ns/anno.jsonld')
  const flagged = collection.first.items.find(
    (item: { 'schema:name': string }) => item['schema:name'] === 'Fog sits here at dawn',
  )
  expect(flagged.motivation).toBe('commenting')
  expect(flagged.body.map((body: { value: string }) => body.value)).toContain('Blind spot')
})

test('nothing is wider than a 320 px screen', async ({ browser }, testInfo) => {
  // A plain browser, not phone emulation: emulated phones zoom out to fit wide pages, which
  // hid a header that overflowed at 320 px.
  test.skip(testInfo.project.name !== 'chromium')
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 320, height: 640 },
  })
  const page = await context.newPage()
  const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth)

  await page.goto('/?blindSpots=true')
  await expect(page.getByRole('button', { name: 'Map legend' })).toBeInViewport()
  expect(await pageWidth()).toBeLessThanOrEqual(320)

  await page.getByRole('button', { name: 'Map panel' }).click()
  await page.getByRole('button', { name: 'Map panel' }).click()
  expect(await pageWidth()).toBeLessThanOrEqual(320)

  await page.goto('/about')
  expect(await pageWidth()).toBeLessThanOrEqual(320)
  await context.close()
})

test('the half-raised sheet scrolls to the end of both tabs', async ({ page }) => {
  // Half-raised, the sheet sits partly below the screen; its last content must still scroll
  // into view (it used to stay cut off, with nothing to scroll).
  test.skip((page.viewportSize()?.width ?? 1024) >= 768, 'The sheet exists on phones only')
  await page.goto('/?panel=notes')
  await page.getByRole('button', { name: 'Map panel' }).click() // collapsed → half
  await page.waitForTimeout(400)

  const bottomAfterScrollingToEnd = async (target: Locator) => {
    await page.locator('aside > div').evaluate((body) => {
      body.scrollTop = body.scrollHeight
    })
    return (await target.boundingBox())?.y ?? Number.POSITIVE_INFINITY
  }
  const screenHeight = page.viewportSize()?.height ?? 0
  const panel = page.getByRole('complementary', { name: 'Map panel' })

  const lastNote = panel.locator('li[data-annotation-id]').last()
  const lastNoteHeight = (await lastNote.boundingBox())?.height ?? 0
  expect((await bottomAfterScrollingToEnd(lastNote)) + lastNoteHeight).toBeLessThanOrEqual(
    screenHeight,
  )

  await panel.getByRole('tab', { name: 'Layers' }).click()
  const methodLink = panel.getByRole('link', { name: 'Sources and method' })
  const linkHeight = (await methodLink.boundingBox())?.height ?? 0
  expect((await bottomAfterScrollingToEnd(methodLink)) + linkHeight).toBeLessThanOrEqual(
    screenHeight,
  )
})
