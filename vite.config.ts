import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root: path.join(root, 'client'),
  plugins: [react(), tailwindcss()],
  build: { outDir: path.join(root, 'dist'), emptyOutDir: true },
  server: {
    fs: {
      // Vite może wysyłać do przeglądarek tylko pliki z tych folderów.
      // songs.ts leży poza nimi, więc telefon go nie pobierze.
      strict: true,
      allow: ['client', 'shared', 'node_modules'].map((dir) => path.join(root, dir)),
    },
  },
})
