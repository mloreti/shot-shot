import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }

for (const reopened of [false, true]) {
  test(`Update switches versions when the app was ${reopened ? 'reopened' : 'left open since its first visit'}`, async ({ page }) => {
    let released = false
    const server = createServer((q, r) => {
      const f = q.url!.split('?')[0]!.replace('/shot-shot/', '/'), file = join('dist', f === '/' ? 'index.html' : f)
      if (!existsSync(file)) { r.writeHead(404); return void r.end() }
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      r.end(f === '/sw.js' && released ? `${readFileSync(file, 'utf8')}\n// next version` : readFileSync(file))
    })
    await new Promise<void>((done) => server.listen(0, done))
    try {
      await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/shot-shot/`)
      await page.evaluate(() => navigator.serviceWorker.ready)
      if (reopened) { await page.reload(); await expect(page.getByText('No rounds yet.')).toBeVisible() }
      released = true
      await page.evaluate(async () => { (window as { before?: boolean }).before = true; await (await navigator.serviceWorker.getRegistration())!.update() })
      const loaded = page.waitForEvent('load')
      await page.getByRole('button', { name: 'Update' }).click()
      await loaded
      await expect(page.getByText('No rounds yet.')).toBeVisible()
      expect(await page.evaluate(() => 'before' in window)).toBe(false)
      expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(false)
      await expect(page.getByText('A new version is ready.')).toHaveCount(0)
    } finally { server.closeAllConnections(); server.close() }
  })
}
