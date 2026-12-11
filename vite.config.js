import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Mirror the public Amplify routes for local development and preview.
const routes = new Map([
  ['/vim-protocol', '/vim-protocol/index.html'],
  ['/neon-sudoku', '/neon-sudoku/index.html'],
  ['/neon-sudoku/terms', '/neon-sudoku/terms.html'],
  ['/neon-sudoku/privacy', '/neon-sudoku/privacy.html'],
])

function serveGames(server) {
  server.middlewares.use((req, res, next) => {
    const url = new URL(req.url, 'http://localhost')
    const page = routes.get(url.pathname.replace(/\/$/, ''))
    if (page) req.url = page + url.search
    next()
  })
}

export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [
    react(),
    {
      name: 'coding-around-games',
      configureServer: serveGames,
      configurePreviewServer: serveGames,
      writeBundle({ dir }) {
        // Keep the published site limited to these games and site metadata.
        for (const path of ['coding-around-mark.svg', 'robots.txt', 'sitemap.xml', 'vim-protocol', 'neon-sudoku']) {
          cpSync(join('public', path), join(dir, path), { recursive: true })
        }
      },
    },
  ],
})
