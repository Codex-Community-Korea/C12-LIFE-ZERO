import { defineConfig } from '@playwright/test'

const production=process.env.LIFE_ZERO_PREVIEW==='1'
const port=Number(process.env.LIFE_ZERO_PORT)||(production?4173:5173)
const url='http://127.0.0.1:'+port
export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts', workers: 1, timeout: 60000,
  use: {baseURL:url, viewport:{width:1280,height:720}, reducedMotion:'reduce'},
  webServer: { command:`node_modules/.bin/vite ${production?'preview ':''}--host 127.0.0.1 --port ${port} --strictPort`,
    url, reuseExistingServer:!production||!!process.env.LIFE_ZERO_PORT },
})
