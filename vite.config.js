import { defineConfig } from 'vite'
import { cp, copyFile } from 'node:fs/promises'

export default defineConfig({
  base: './',
  plugins: [{
    name: 'preserve-legacy-demo',
    async closeBundle() {
      await Promise.all([
        copyFile('legacy.html', 'dist/legacy.html'),
        cp('assets', 'dist/assets', { recursive: true }),
        cp('model-assets', 'dist/model-assets', { recursive: true })
      ])
    }
  }]
})
