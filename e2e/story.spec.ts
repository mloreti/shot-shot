import { expect, test } from '@playwright/test'

test('the round page opens on its own, fits small phones, and works offline beside the app', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./the-gate/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The driver held up')
  await expect(page.locator('.hole')).toHaveCount(9)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const total = page.locator('.total .sg')
  await expect(total).toHaveText('−5.2')
  await page.getByRole('button', { name: 'Scratch (estimated)' }).click()
  await expect(total).not.toHaveText('−5.2')
  await page.getByRole('link', { name: 'Hole 6', exact: true }).click()
  await expect(page.locator('#hole-6')).toBeInViewport()
  await page.getByRole('link', { name: 'Shot Shot' }).click()
  await expect(page.getByText('No rounds yet.')).toBeVisible()
  expect(errors).toEqual([])
})
