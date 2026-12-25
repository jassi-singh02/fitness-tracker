import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  test: {
    // jsdom is a pretend browser, so components can be rendered in tests
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    env: { VITE_API_URL: 'http://api.test' },
  },
})
