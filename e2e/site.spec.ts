import { expect, test } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'

// One folder per round
const ROUNDS = readdirSync('.').filter((d) => !['dist', 'node_modules', 'public', 'practice', 'dispersion', 'rounds'].includes(d) && existsSync(`${d}/index.html`))

test('lists every round and opens one, on a small phone and offline', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('link', { name: 'Rounds' }).click()
  await expect(page.locator('.card')).toHaveCount(ROUNDS.length)
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth)
  expect(await fits()).toBe(320)
  for (const id of ROUNDS) {
    await page.goto(`./${id}/`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await fits(), id).toBe(320)
    await page.getByRole('link', { name: 'All rounds' }).click()
    await expect(page.getByRole('heading', { name: 'Rounds' })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('home is just links to rounds, dispersion and practice', async ({ page }) => {
  for (const name of ['Rounds', 'Dispersion', 'Practice']) {
    await page.goto('./')
    await expect(page.getByRole('link')).toHaveCount(3)
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await page.getByRole('link', { name: 'Home' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Shot Shot' })).toBeVisible()
  }
})

test('The Gate tells the story of the round', async ({ page }) => {
  await page.goto('./rounds/')
  const card = page.locator('.card[href="../the-gate/"]')
  await expect(card).toContainText('39')
  await card.click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The driver held up')
  await expect(page.locator('.hole')).toHaveCount(9)
  await expect(page.locator('#hole-1 .yd').last()).toHaveText('130 yd')
  await expect(page.locator('#hole-1 .yd').first()).toHaveText('~245 yd')
  const total = page.locator('.total .sg')
  await expect(total).toHaveText('−5.2')
  await page.getByRole('button', { name: 'Scratch (estimated)' }).click()
  await expect(total).not.toHaveText('−5.2')
  await page.getByRole('link', { name: 'Hole 6', exact: true }).click()
  await expect(page.locator('#hole-6')).toBeInViewport()
})

test('one practice page covers every round and is linked from every page', async ({ page }) => {
  for (const from of ['./', ...ROUNDS.map((id) => `./${id}/`)]) {
    await page.goto(from)
    await page.getByRole('link', { name: /practice/i }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Practice' }), from).toBeInViewport()
  }
  await page.setViewportSize({ width: 320, height: 640 })
  for (const d of await page.locator('summary').all()) await d.click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  for (const id of ROUNDS) await expect(page.locator(`a[href="../${id}/"]`).first()).toBeVisible()
  // The plan used to be on a round's page
  await page.goto('./the-gate-2/#plan')
  await expect(page).toHaveURL(/\/practice\/$/)
})

test('keeps track of a practice drill, through a reload and offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./practice/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await expect(page.getByText('0 of 4 done today')).toBeVisible()
  await page.getByRole('link', { name: 'Start Driver', exact: true }).click()
  const tapN = async (name: string, n: number) => { for (let i = 0; i < n; i++) await page.getByRole('button', { name, exact: true }).click() }
  for (const _ of [1, 2]) {
    await tapN('Center', 5)
    await page.getByRole('button', { name: 'Next step' }).click()
  }
  await tapN('Center', 5)
  await tapN('Toe or heel', 2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await expect(page.getByRole('button', { name: 'Center', exact: true })).toBeInViewport({ ratio: 1 })

  await page.reload()
  await expect(page.locator('.count')).toContainText('5')
  await expect(page.locator('.count')).toContainText('7 to go')
  // The dots are drawn side by side, not stacked
  expect(new Set(await page.locator('.dots i').evaluateAll((e) => e.map((x) => `${x.getBoundingClientRect().x},${x.getBoundingClientRect().y}`))).size).toBe(14)
  await tapN('Toe or heel', 1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await tapN('Center', 7)
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'Goal hit.' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('1 of 4 done today')).toBeVisible()
  await expect(page.getByText('Scores: 12 of 14')).toBeVisible()
  await page.reload()
  await expect(page.getByText('1 of 4 done today')).toBeVisible()
})

test('the driver test compares two setups', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./practice/')
  await page.getByRole('link', { name: 'Start Driver test' }).click()
  for (const [i, n] of [1, 5, 2, 4].entries()) {
    for (let b = 0; b < 5; b++) await page.getByRole('button', { name: b < n ? 'Center' : 'Toe or clip', exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.getByRole('button', { name: i < 3 ? 'Next step' : 'Finish' }).click()
  }
  await expect(page.getByRole('heading', { name: 'It’s your setup' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Weight forward 3, driver setup 9, of 10.')).toBeVisible()
  await expect(page.getByText('0 of 4 done today')).toBeVisible()
})

test('shows where drives and approaches finish', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const from of ['./practice/', ...ROUNDS.map((id) => `./${id}/`), './']) {
    await page.goto(from)
    await page.getByRole('link', { name: /dispersion/i }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dispersion' }), from).toBeInViewport()
  }
  const [drives, approaches] = [page.locator('.plot').nth(0), page.locator('.plot').nth(1)]
  await expect(drives.locator('.hit-it, .missed')).toHaveCount(7 * ROUNDS.length)
  await page.getByRole('button', { name: 'Round 3' }).click()
  await expect(drives.locator('.missed')).toHaveCount(3)
  await drives.locator('.missed').first().click()
  await expect(drives.locator('.picked')).toContainText('off the toe')
  await page.getByRole('button', { name: '200', exact: true }).click()
  await expect(approaches.locator('.missed')).toHaveCount(3)
  for (const d of await page.locator('summary').all()) await d.click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  // Taps land on the right shot on a wide screen too
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.getByRole('button', { name: 'Round 2' }).click()
  await drives.locator('.missed').nth(1).click()
  await expect(drives.locator('.picked')).toContainText('round 2, hole 3')
})
