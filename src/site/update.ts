import { registerSW } from 'virtual:pwa-register'

/**
 * New versions install and reload by themselves. The browser only looks for one when a page loads, and an
 * installed app brought back from the background doesn't load a page, so this also looks each time it's shown.
 */
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    const look = () => { if (document.visibilityState === 'visible') registration?.update().catch(() => { /* offline */ }) }
    document.addEventListener('visibilitychange', look)
    window.addEventListener('pageshow', look)
  },
})
