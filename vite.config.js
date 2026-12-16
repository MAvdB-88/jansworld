import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  base: '/',
  server: {
    port: 5173,
    open: true
  },
  build: {
    outDir: 'dist',
    minify: 'esbuild',
    rollupOptions: {
      // One page per game, plus the landing page at /
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        jansworld: resolve(import.meta.dirname, 'jansworld/index.html'),
        goudaracer: resolve(import.meta.dirname, 'goudaracer/index.html')
      }
    }
  }
})
