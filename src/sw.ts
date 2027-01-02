import { addRoute, matchPrecache, precache } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'

/**
 * Pages come from the network first, so opening the app always shows the newest version. The saved copy is
 * only used offline or when the network takes too long. Scripts and styles have a new name whenever they
 * change, so their saved copies are never out of date.
 */
declare const self: { __WB_MANIFEST: Parameters<typeof precache>[0]; skipWaiting(): Promise<void>; addEventListener(type: 'activate', f: (e: { waitUntil(p: Promise<unknown>): void }) => void): void; clients: { claim(): Promise<void> } }
const PATIENCE = 3000

precache(self.__WB_MANIFEST)
registerRoute(({ request }) => request.mode === 'navigate', async ({ url }) => {
  const saved = () => matchPrecache(url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname)
  const fresh = fetch(url.href, { cache: 'no-cache' })
  const late = new Promise<undefined>((done) => setTimeout(done, PATIENCE))
  const res = await Promise.race([fresh, late]).catch(() => undefined)
  // A page load may not be answered with a response that was itself redirected
  if (res?.redirected) return Response.redirect(res.url)
  return res?.ok ? res : ((await saved()) ?? res ?? fresh)
})
addRoute()

void self.skipWaiting()
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
