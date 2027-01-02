/**
 * Opening the app always loads the newest page (see src/sw.ts). An app brought back from the background
 * doesn't load a page, so this asks whether the page it's showing is still the newest, and reloads if not.
 */
const ASSETS = /\/assets\/[^"']+/g
const drawn = new Set(document.documentElement.outerHTML.match(ASSETS))

async function look() {
  if (document.visibilityState !== 'visible') return
  try {
    // The question mark keeps the saved copy from answering
    const res = await fetch(`${location.pathname}?now`, { cache: 'no-cache' })
    if (res.ok && (await res.text()).match(ASSETS)?.some((a) => !drawn.has(a))) location.reload()
  } catch { /* offline */ }
}
if (import.meta.env.PROD) {
  void navigator.serviceWorker?.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => { /* private browsing */ })
  document.addEventListener('visibilitychange', () => void look())
  window.addEventListener('pageshow', (e) => { if (e.persisted) void look() })
}
