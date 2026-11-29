import { defineConfig } from 'vite'
import { cp, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      input: {
        workshop: fileURLToPath(new URL('./index.html', import.meta.url)),
        viewer: fileURLToPath(new URL('./3d/index.html', import.meta.url)),
        detail: fileURLToPath(new URL('./3d/detail/index.html', import.meta.url))
      }
    }
  },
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
