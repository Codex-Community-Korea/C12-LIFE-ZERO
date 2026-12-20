import { existsSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

// Snapshot optional files on startup so absent art never triggers network errors.
const optionalAssets = 'public/assets'
const inventory = existsSync(optionalAssets) ? readdirSync(optionalAssets, { recursive: true }) : []
export default defineConfig({
  define: {
    __ASSETS__: JSON.stringify(inventory.map(p => p.replaceAll('\\','/'))),
  },
  build: {
    rolldownOptions: { output: { codeSplitting: { groups: [{name:'phaser',test: /node_modules[\\/]phaser/}] } } },
  },
})
