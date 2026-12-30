import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4173/shot-shot/', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    acceptDownloads: true,
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173/shot-shot/', reuseExistingServer: false },
})
