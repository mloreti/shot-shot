import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

type H = { par: number; yd: number; shots: string[] }
const ROUND = JSON.parse(readFileSync('e2e/round18.json', 'utf8')) as H[]
const want = JSON.parse(execFileSync('python3', ['tools/check-round.py'], { encoding: 'utf8' }).split('\n')[0]!) as Record<string, number>
const signed = (n: number, d: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(d)}`

let taps = 0
const tap = async (p: Page, name: string | RegExp, exact = true) => { taps++; await p.getByRole('button', { name, exact }).click() }
const digits = async (p: Page, n: string) => { for (const c of n) await tap(p, c) }

async function newRound(p: Page, holes = '18 holes') {
  await p.goto('./#/new')
  await p.getByLabel('Course').fill('Test Links')
  await p.getByLabel('Tees').fill('White')
  await tap(p, holes)
  await tap(p, 'Start entering')
}
async function playHole(p: Page, h: H, n: number) {
  await expect(p.getByText(`Hole ${n}`, { exact: true })).toBeVisible()
  if (h.par !== 4) await tap(p, `Par ${h.par}`)
  await digits(p, String(h.yd))
  await tap(p, `Start hole ${n}`)
  for (const [i, s] of h.shots.entries()) {
    await expect(p.getByText(`Shot ${i + 1}`, { exact: true })).toBeVisible()
    if (s === 'in') await tap(p, 'In the hole')
    else if (s === 'gimme') await tap(p, /Gimme/, false)
    else if (s === 'ob') await tap(p, /OB, replay/, false)
    else {
      if (s.startsWith('p1')) await tap(p, /Penalty/, false)
      const [lie, d] = s.replace('p1 ', '').split(' ') as [string, string]
      const b = p.getByRole('button', { name: lie[0]!.toUpperCase() + lie.slice(1), exact: true })
      if ((await b.getAttribute('aria-pressed')) !== 'true') { taps++; await b.click() }
      await digits(p, d)
      await tap(p, 'Next shot')
    }
  }
}

test('a full 18-hole round matches a separate calculation, then backs up and restores', async ({ page }) => {
  test.setTimeout(120_000)
  page.on('dialog', (d) => void d.accept())
  await newRound(page)
  for (const [i, h] of ROUND.entries()) {
    await playHole(page, h, i + 1)
    if (i === 8) { // close and reopen mid-round, once the last tap shows as saved
      await expect(page.getByText('Hole 10', { exact: true })).toBeVisible()
      await page.goto('about:blank')
      await page.goto('./')
      await page.getByText('Resume round').click()
    }
  }
  await tap(page, 'Finish round')
  console.log(`Taps for 18 holes: ${taps}`)
  const check = async () => {
    await expect(page.getByTestId('score')).toHaveText(String(want.score))
    await expect(page.getByTestId('sg-total')).toHaveText(signed(want.total!, 1))
    for (const c of ['ott', 'approach', 'short', 'putting']) await expect(page.getByTestId(`sg-${c}`)).toHaveText(signed(want[c]!, 2))
    await expect(page.getByText('do not add up')).toHaveCount(0)
  }
  await expect(page.getByText('Back up your rounds.')).toBeVisible()
  await expect(page.getByTestId('score')).toHaveText(String(want.score))
  const againstTarget = await page.getByTestId('sg-total').textContent()
  const roundUrl = page.url()

  // Changing the baseline recalculates a past round
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
  await tap(page, 'PGA Tour')
  await page.goto(roundUrl)
  await check()
  expect(againstTarget).not.toBe(signed(want.total!, 1))

  // Back up, wipe, restore
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const dl = page.waitForEvent('download')
  await tap(page, 'Back up now')
  const file = await (await dl).path()
  await expect(page.getByText('Back up your rounds.')).toHaveCount(0)
  await tap(page, 'Delete round')
  await expect(page.getByText('No rounds yet.')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click()
  await page.getByTestId('restore').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(file) })
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.goto(roundUrl)
  await check()
})

test('undo, editing a past shot, and picking up', async ({ page }) => {
  await newRound(page, 'Front 9')
  await playHole(page, { par: 4, yd: 400, shots: ['fairway 150'] }, 1)
  await tap(page, 'Undo')
  await expect(page.getByText('Shot 1', { exact: true })).toBeVisible()
  await digits(page, '150'); await tap(page, 'Next shot')
  await digits(page, '20'); await tap(page, 'Next shot')
  await tap(page, /Edit shots/, false)
  await page.getByRole('button', { name: /Fairway, 150 yd/ }).click()
  await page.getByLabel(/Distance to the hole/).fill('135')
  await tap(page, 'Save shot')
  await tap(page, 'In the hole')
  await expect(page.getByText('Hole 2', { exact: true })).toBeVisible()
  await tap(page, 'Previous hole')
  await expect(page.getByText('Fairway, 135 yd')).toBeVisible()
  await expect(page.getByText('3', { exact: true }).first()).toBeVisible()
  await tap(page, 'Next hole')
  await digits(page, '380'); await tap(page, 'Start hole 2')
  await tap(page, 'Picked up')
  await tap(page, 'Save score')
  await expect(page.getByText('Hole 3', { exact: true })).toBeVisible()
  await expect(page.getByText('9 (+1) thru 2')).toBeVisible()
})

test('unfinished rounds can be deleted, one at a time', async ({ page }) => {
  let say = '', accept = false
  page.on('dialog', (d) => { say = d.message(); void (accept ? d.accept() : d.dismiss()) })
  await newRound(page, 'Front 9')
  await playHole(page, { par: 4, yd: 400, shots: ['fairway 150'] }, 1)
  await expect(page.getByText('Shot 2', { exact: true })).toBeVisible()
  await newRound(page, 'Front 9')
  await expect(page.getByText('Hole 1', { exact: true })).toBeVisible()
  await page.goto('./#/')
  const drafts = page.getByText('Resume round'), del = page.getByRole('button', { name: /Delete unfinished round/ })
  await expect(drafts).toHaveCount(2)
  await del.first().click()
  expect(say).toContain('cannot be undone')
  await expect(drafts).toHaveCount(2) // said no
  accept = true
  await del.first().click()
  await expect(drafts).toHaveCount(1)
  // Also from inside the round
  await drafts.click()
  await page.locator('.pill').click()
  await tap(page, 'Delete round')
  await expect(page.getByText('No rounds yet.')).toBeVisible()
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await newRound(page, 'Front 9')
  await playHole(page, { par: 3, yd: 160, shots: ['green 10', 'in'] }, 1)
  await page.reload()
  await page.goto('./')
  await expect(page.getByText('Resume round')).toBeVisible()
})

for (const [w, h] of [[320, 568], [375, 667], [390, 844]] as const) {
  test(`no sideways scrolling at ${w}px, and sample data deletes in one tap`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('./')
    await tap(page, 'Try it with sample data')
    const shot = async (name: string) => {
      const over = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width > 0).map((e) => e.outerHTML.slice(0, 80)))
      expect(over, name).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w)
      const split = await page.evaluate(() => [...document.querySelectorAll('.big b, .pair b, .brand h1, figcaption b, .tile b, .sg')].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((c) => c.width > 0 && c.height > 12).map((c) => Math.round(c.top))).size > 1 }).map((e) => e.textContent))
      expect(split, `${name}: numbers stay on one line`).toEqual([])
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${w}-${name}.png`, fullPage: true })
    }
    await expect(page.getByRole('button', { name: 'Delete sample data' })).toBeVisible()
    await shot('home')
    await page.locator('.list a').first().click(); await expect(page.getByText('Costliest shots')).toBeVisible(); await shot('round')
    for (const t of ['Courses', 'Trends', 'Practice', 'Settings']) { await page.getByRole('link', { name: t, exact: true }).click(); await expect(page.locator('h1')).toContainText(t); if (t === 'Trends') { await page.getByRole('button', { name: 'Filters' }).click(); await shot('filters'); await page.getByRole('button', { name: 'Close' }).click() } await shot(t) }
    await newRound(page); await shot('setup')
    await digits(page, '400'); await tap(page, 'Start hole 1'); await expect(page.getByText('Where did it finish?')).toBeVisible(); await shot('shot')
    await expect(page.getByRole('button', { name: 'In the hole' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => [...document.querySelectorAll('.lies button')].filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent))).toEqual([])
    if (h >= 844) { // leave 81px for an iPhone's notch and home bar
      const content = await page.evaluate(() => { const m = document.querySelector<HTMLElement>('.play')!; m.style.minHeight = '0'; const v = m.getBoundingClientRect().height; m.style.minHeight = ''; return v })
      expect(content, 'entry fits one screen').toBeLessThanOrEqual(h - 81)
    }
    await tap(page, /Miss/, false); await tap(page, 'Right'); await shot('miss')
    await page.goto('./#/')
    await tap(page, 'Delete sample data')
    await expect(page.getByRole('button', { name: 'Delete sample data' })).toHaveCount(0)
  })
}
