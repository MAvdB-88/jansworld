import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'

// The whole site lives under /jansworld/ (vandenberg.work/jansworld/...). The build goes to dist/jansworld/,
// and dist/_redirects sends the old addresses there.
const REDIRECTS = `/ /jansworld/ 302
/goudaracer /jansworld/goudaracer/ 301
/goudaracer/* /jansworld/goudaracer/:splat 301
`;

function writeRedirects() {
  return {
    name: 'write-redirects',
    apply: 'build',
    closeBundle() {
      writeFileSync(resolve(import.meta.dirname, 'dist/_redirects'), REDIRECTS);
    }
  };
}

export default defineConfig({
  base: '/jansworld/',
  plugins: [writeRedirects()],
  server: {
    port: 5173,
    open: true
  },
  build: {
    outDir: 'dist/jansworld',
    emptyOutDir: true,
    minify: 'esbuild',
    rollupOptions: {
      // One page per game, plus the landing page at /jansworld/
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        aliens: resolve(import.meta.dirname, 'aliens/index.html'),
        goudaracer: resolve(import.meta.dirname, 'goudaracer/index.html')
      }
    }
  }
})
