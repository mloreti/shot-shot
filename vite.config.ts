import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the project from /<repo>/
const base = '/shot-shot/'

export default defineConfig({
  base,
  // The app, plus a one-off page about a single round at /the-gate/
  build: { rollupOptions: { input: ['index.html', 'the-gate/index.html'] } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'], navigateFallbackDenylist: [/\/the-gate(\/|$)/] },
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Shot Shot', short_name: 'Shot Shot',
        description: 'See where you lose strokes and what to practice.',
        id: base, start_url: base, scope: base, display: 'standalone', orientation: 'portrait',
        background_color: '#f3f5f3', theme_color: '#f3f5f3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
