import { existsSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the project from /<repo>/
const base = '/shot-shot/'

export default defineConfig({
  base,
  // The list of rounds, plus one page per round: any folder here with an index.html
  build: { rollupOptions: { input: ['index.html', ...readdirSync('.').filter((d) => !['dist', 'public', 'node_modules'].includes(d) && existsSync(`${d}/index.html`)).map((d) => `${d}/index.html`)] } },
  plugins: [
    react(),
    VitePWA({
      // Our own worker, src/sw.ts: pages from the network first. Registered in src/site/update.ts.
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', injectRegister: null,
      injectManifest: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Shot Shot', short_name: 'Shot Shot',
        description: 'Rounds of golf, from a Garmin walk to strokes gained.',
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
