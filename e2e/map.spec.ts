import { expect, test, type Page } from '@playwright/test'

// A made-up course, not a real place
const YD = (Math.PI / 180) * 6371008.8 / 0.9144, O = { lat: 40, lng: -100 }
const at = ([x, y]: number[]) => ({ lat: O.lat + y! / YD, lng: O.lng + x! / (YD * Math.cos((O.lat * Math.PI) / 180)) })
const box = (x: number, y: number, w: number, h: number) => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]
const shape = (kind: string, ring: number[][], hole: number | null = 1) => ({ id: `${kind}${ring[0]}`, kind, hole, source: 'drawn', ring: ring.map(at) })
// Hole 1 runs due east, so nothing here can pass by treating up as north
const COURSE = {
  id: 'c1', name: 'Made Up', tees: '', center: at([150, 0]), osmImportedAt: null, createdAt: '', updatedAt: '',
  holes: Array.from({ length: 9 }, (_, i) => ({ number: i + 1, par: 4, yardageYd: null, line: i === 0 ? [[0, 0], [300, 0]].map(at) : null })),
  features: [shape('green', box(300, 0, 15, 15)), shape('fairway', box(180, 0, 70, 20)), shape('water', box(150, 60, 60, 20), null), shape('ob', box(150, -90, 100, 30), null)],
}
const tap = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' }).click()
const ready = (p: Page) => expect(p.locator('.map-gl[data-ready=true]')).toBeVisible()

async function openHole(page: Page, course: object = COURSE) {
  await page.goto('./#/courses')
  await expect(page.getByText('Map a course')).toBeVisible()
  await page.evaluate((c) => new Promise<void>((done) => {
    const q = indexedDB.open('shot-shot')
    q.onsuccess = () => { const t = q.result.transaction('courses', 'readwrite'); t.objectStore('courses').put(c); t.oncomplete = () => { q.result.close(); done() } }
  }), course)
  await page.goto('about:blank'); await page.goto('./#/new')
  await page.getByLabel('Course').fill('Made Up')
  await expect(page.getByText('This course has a map')).toBeVisible()
  await tap(page, 'Start entering')
  await ready(page)
}
const mid = async (page: Page, sel: string) => { const b = (await page.locator(sel).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
/** Taps a spot given in yards forward and right of where the shot is played, using the start marker and flag for scale. */
async function tapAt(page: Page, forward: number, right: number, left: number) {
  const s = await mid(page, '.mk-start'), f = (await page.locator('.mk-pin').boundingBox())!
  const g = { x: f.x, y: f.y + f.height }, k = Math.hypot(g.x - s.x, g.y - s.y) / left
  expect(Math.abs(g.x - s.x), 'the green is straight up the screen').toBeLessThan(4)
  expect(g.y).toBeLessThan(s.y)
  await page.touchscreen.tap(s.x + right * k, s.y - forward * k)
}
const about = (text: string | null, want: number[], slack = 3) => {
  const got = (text ?? '').match(/\d+/g)!.map(Number)
  want.forEach((w, i) => expect(Math.abs(got[i]! - w), `${text} should be about ${want}`).toBeLessThanOrEqual(slack))
}

test('logs a hole by tapping, with the lie, distance and miss worked out', async ({ page }) => {
  page.on('dialog', (d) => void d.accept())
  await openHole(page)
  await expect(page.getByText('Par 4 · 300 yd')).toBeVisible()
  await tapAt(page, 220, 0, 300) // aimed
  await expect(page.getByText('Tap where it finished')).toBeVisible()
  await tapAt(page, 200, 15, 300)
  await expect(page.getByRole('button', { name: 'Fairway' })).toHaveAttribute('aria-pressed', 'true')
  about(await page.getByTestId('left').textContent(), [101])
  const miss = page.locator('.dist small')
  await expect(miss).toContainText(/right.*short/)
  about(await miss.textContent(), [15, 20])
  await tap(page, 'Rough') // the map only suggests
  await tap(page, 'Next shot')

  await expect(page.getByText('Shot 2', { exact: true })).toBeVisible()
  await expect(page.locator('.lie-panel').getByText('Rough')).toBeVisible()
  await page.waitForTimeout(300)
  await tap(page, 'At the flag')
  await tapAt(page, 95, -4, 101)
  await expect(page.getByRole('button', { name: 'Green', exact: true })).toHaveAttribute('aria-pressed', 'true')
  about(await page.getByTestId('left').textContent(), [21], 6) // feet
  await tap(page, 'Next shot')

  // Putts go to the keypad
  await expect(page.getByText('Where did it finish?')).toBeVisible()
  await tap(page, 'In the hole')
  await expect(page.getByText('3 (−1) thru 1')).toBeVisible()
  await tap(page, 'Previous hole')
  await expect(page.locator('.shots')).toContainText(/right.*short/)
  await tap(page, 'Finish round')
  await expect(page.getByText('do not add up')).toHaveCount(0)
  await page.getByRole('link', { name: 'Trends' }).click()
  await expect(page.getByRole('heading', { name: 'Dispersion' })).toBeVisible()
  await expect(page.getByText('Low confidence: fewer than 30 shots').last()).toBeVisible()
})

test('water, out of bounds, undo and moving the flag', async ({ page }) => {
  await openHole(page)
  await tapAt(page, 200, 0, 300)
  await tapAt(page, 150, -60, 300)
  await expect(page.getByText('That’s in the water')).toBeVisible()
  await tap(page, 'Drop, +1')
  await tapAt(page, 140, -30, 300)
  // The miss is to the lost ball, not the drop
  about(await page.locator('.dist small').textContent(), [60, 50])
  await tap(page, 'Next shot')
  await tap(page, /Edit shots/)
  await expect(page.locator('.shots')).toContainText('+1 penalty')
  await tap(page, 'Close')
  await tap(page, 'Undo')
  await expect(page.getByText('Shot 1', { exact: true })).toBeVisible()
  await page.waitForTimeout(300)
  await tapAt(page, 200, 0, 300)
  await tapAt(page, 150, 90, 300)
  await expect(page.getByText('That’s out of bounds')).toBeVisible()
  await tap(page, 'Replay, +1')
  await expect(page.getByText('Shot 2', { exact: true })).toBeVisible()
  await expect(page.locator('.lie-panel')).toContainText('300')
  await page.waitForTimeout(300)
  await tapAt(page, 200, 0, 300); await tapAt(page, 200, 0, 300)
  await tap(page, 'Next shot')
  await expect(page.locator('.lie-panel b')).toContainText(/^(9[89]|10[0-2])/)
  await page.waitForTimeout(300)
  await tap(page, 'Move flag')
  await tapAt(page, 90, 0, 100)
  await expect(page.locator('.lie-panel b')).toContainText(/^(8[7-9]|9[0-3])/)
  // The keypad is always one tap away
  await tap(page, 'Use the keypad')
  await expect(page.getByText('Where did it finish?')).toBeVisible()
  await tap(page, 'Use the map')
  await ready(page)
})

test('draws a course by hand, keeps it, and works offline', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.goto('./#/new-course')
  await page.getByLabel('Name').fill('Drawn')
  await page.getByLabel('Where it is').fill('somewhere')
  await expect(page.getByText('No location in that')).toBeVisible()
  await page.getByLabel('Where it is').fill('40, -100')
  await tap(page, '9 holes')
  await tap(page, 'Look on OpenStreetMap')
  await expect(page.getByText('Could not reach OpenStreetMap')).toBeVisible()
  await tap(page, 'Draw it myself')
  await ready(page)
  const m = (await page.locator('.map-box').boundingBox())!
  const put = async (x: number, y: number) => page.touchscreen.tap(m.x + x * m.width, m.y + y * m.height)
  await tap(page, 'Green')
  for (const [x, y] of [[0.7, 0.4], [0.8, 0.4], [0.8, 0.5]] as const) await put(x, y)
  await expect(page.getByText('3 points.')).toBeVisible()
  await tap(page, 'Undo tap')
  await expect(page.getByRole('button', { name: 'Done' })).toBeDisabled()
  await put(0.8, 0.5); await put(0.7, 0.5)
  await tap(page, 'Done')
  await expect(page.getByText('Draw the playing line')).toBeVisible()
  // Drawn backwards on purpose: the green shows which end is which
  await tap(page, 'Playing line')
  await put(0.75, 0.45); await put(0.2, 0.45)
  await tap(page, 'Done')
  await expect(page.getByText('This hole is ready')).toBeVisible()
  await page.waitForTimeout(400)
  // Tee at the bottom, green at the top
  await expect(page.locator('.mk-label')).toHaveCount(1)
  expect((await mid(page, '.mk-label')).y).toBeLessThan(m.y + m.height * 0.35)
  await tap(page, 'Undo')
  await expect(page.getByText('Draw the playing line')).toBeVisible()
  await tap(page, 'Playing line'); await page.waitForTimeout(300)
  await put(0.2, 0.45); await put(0.75, 0.45); await tap(page, 'Done')
  await expect(page.getByText('This hole is ready')).toBeVisible()
  await page.reload()
  await ready(page)
  await expect(page.getByText('This hole is ready')).toBeVisible()
  await page.getByRole('link', { name: 'Leave the map' }).click()
  await expect(page.getByText('1 of 9 holes mapped')).toBeVisible()
})

test('imports from OpenStreetMap after showing what is mapped', async ({ page }) => {
  let asked = 0, id = 1
  const elements: object[] = []
  const way = (pts: number[][], tags: object, close = true) => {
    const nodes = pts.map((p) => { const q = at(p); elements.push({ type: 'node', id, lat: q.lat, lon: q.lng }); return id++ })
    elements.push({ type: 'way', id: id++, nodes: close ? [...nodes, nodes[0]] : nodes, tags })
  }
  way(box(150, 0, 300, 200), { leisure: 'golf_course', name: 'Made Up' })
  way([[0, 0], [300, 0]], { golf: 'hole', ref: '1', par: '4' }, false)
  way([[0, 50], [150, 50]], { golf: 'hole', ref: '2', par: '3' }, false)
  way(box(300, 0, 12, 12), { golf: 'green' })
  await page.route('https://overpass-api.de/**', (r) => { asked++; return r.fulfill({ json: { elements }, headers: { 'access-control-allow-origin': '*' } }) })
  await page.goto('./#/new-course')
  await page.getByLabel('Name').fill('Made Up')
  await page.getByLabel('Where it is').fill('https://www.google.com/maps/@40,-100,17z')
  await tap(page, 'Look on OpenStreetMap')
  await expect(page.getByText('2 holes mapped')).toBeVisible()
  await expect(page.locator('.report tbody tr').nth(1)).toContainText('direction not certain')
  await tap(page, 'Import this course')
  await ready(page)
  await expect(page.getByText('This hole is ready')).toBeVisible()
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible()
  // A second request straight away is held back to respect the shared server
  await tap(page, 'Made Up')
  await tap(page, 'Import from OpenStreetMap again')
  await expect(page.getByText(/Try again in \d+ seconds/)).toBeVisible()
  expect(asked).toBe(1)
})

test('a course that ships with the app can be added and played offline', async ({ page, context }) => {
  await page.goto('./#/courses')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.getByText('Ready to add')).toBeVisible()
  await context.setOffline(true)
  await page.goto('./#/new')
  await page.getByLabel('Course').fill('The Gate')
  await expect(page.getByText('This course has a map')).toBeVisible()
  await expect(page.getByLabel('Tees')).toHaveValue('Back') // without these the mapped yardages would be ignored
  await tap(page, 'Start entering')
  await expect(page.getByText('Hole 1', { exact: true })).toBeVisible()
  await tap(page, 'Next hole')
  await ready(page)
  await expect(page.getByText('Par 4 · 352 yd')).toBeVisible()
  await page.goto('./#/courses')
  await expect(page.getByText('7 of 9 holes mapped')).toBeVisible()
  await expect(page.getByText('Ready to add')).toHaveCount(0)
})

test('opens a course file and saves one', async ({ page }) => {
  await page.goto('./#/courses')
  const give = (text: string) => page.getByTestId('course-file').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await give('{}')
  await expect(page.getByText('This is not a course file.')).toBeVisible()
  await give(JSON.stringify({ app: 'shot-shot', kind: 'course', formatVersion: 1, course: COURSE }))
  await ready(page)
  await expect(page.getByText('This hole is ready')).toBeVisible()
  await tap(page, 'Made Up')
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const dl = page.waitForEvent('download')
  await tap(page, 'Save as a file')
  expect((await dl).suggestedFilename()).toBe('made-up-course.json')
})

test('shapes still work when the photo server is down', async ({ page }) => {
  await page.route('https://tiledimageservices2.arcgis.com/**', (r) => r.abort())
  const move = (p: { lat: number; lng: number }) => ({ lat: p.lat - 13.8, lng: p.lng + 18.6 }) // into the photo's area
  await openHole(page, { ...COURSE, center: move(COURSE.center), holes: COURSE.holes.map((h) => ({ ...h, line: h.line?.map(move) ?? null })), features: COURSE.features.map((f) => ({ ...f, ring: f.ring.map(move) })) })
  await expect(page.getByText('Photo: Collier')).toHaveCount(0) // off until asked for
  await tap(page, '2026 photo')
  await expect(page.getByText('The photo needs a connection')).toBeVisible()
  await expect(page.getByText('Photo: Collier')).toBeVisible()
  await tapAt(page, 220, 0, 300)
  await expect(page.getByText('Tap where it finished')).toBeVisible()
})

for (const [w, h] of [[320, 568], [390, 844]] as const) {
  test(`the map screen fits at ${w} by ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await openHole(page)
    await tapAt(page, 220, 0, 300); await tapAt(page, 200, 10, 300)
    await expect(page.getByTestId('left')).toBeVisible()
    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight])).toEqual([true, true])
    for (const b of ['Next shot', 'In the hole', 'Picked up', 'Penalty']) await expect(page.getByRole('button', { name: b })).toBeInViewport({ ratio: 1 })
    expect((await page.locator('.map-box').boundingBox())!.height).toBeGreaterThan(170)
  })
}
