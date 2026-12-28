import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the static build also works from a GitHub Pages project sub-path.
// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
})
