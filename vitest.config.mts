import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // Never load the project's .env / .env.local into tests.
  envDir: fileURLToPath(new URL('./tests', import.meta.url)),
  resolve: {
    // Mirrors the "@/*" -> "./*" path in tsconfig.json.
    alias: { '@': root },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./vitest.setup.ts'],
    restoreMocks: true,
    env: {
      // Deterministic, non-production backend URL for lib/env.ts.
      NEXT_PUBLIC_BACKEND_URL: 'http://backend.test',
    },
  },
});
