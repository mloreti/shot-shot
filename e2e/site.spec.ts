import { expect, test } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'

// One folder per round
const ROUNDS = readdirSync('.').filter((d) => !['dist', 'node_modules', 'public'].includes(d) && existsSync(`${d}/index.html`))

test('lists every round and opens one, on a small phone and offline', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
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

test('The Gate tells the story of the round', async ({ page }) => {
  await page.goto('./')
  const card = page.locator('.card[href="./the-gate/"]')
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

test('every page links to the practice plan', async ({ page }) => {
  for (const from of ['./', ...ROUNDS.map((id) => `./${id}/`)]) {
    await page.goto(from)
    await page.evaluate(() => document.fonts.ready)
    await page.getByRole('link', { name: 'Practice plan' }).click()
    // Settles with the plan at the top of the screen, not just passing by
    const top = () => page.locator('#plan').evaluate((e) => Math.abs(e.getBoundingClientRect().top))
    await expect.poll(top, { message: from }).toBeLessThan(3)
    await page.waitForTimeout(700)
    expect(await top(), from).toBeLessThan(3)
  }
})
