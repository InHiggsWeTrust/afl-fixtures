import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    unstubEnvs: true,
    // Hermetic placeholders: tests never read real endpoints from a local .env file.
    env: {
      VITE_FIXTURE_API_URL: 'https://fixture.test/api/fixture',
      VITE_TEAM_LOGO_BASE_URL: 'https://logos.test/logos',
    },
    // Removed once the suite lands, so an empty run can never pass silently.
    passWithNoTests: true,
  },
})
