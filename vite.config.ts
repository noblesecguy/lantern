/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      // Scoped to the logic where a mistake costs the user money or shows them
      // a wrong balance. The read-only Horizon paths are covered by
      // `npm run verify` against the live network instead, where mocked
      // responses would prove nothing about real record shapes.
      include: [
        'src/services/tipService.ts',
        'src/services/horizonService.ts',
        'src/utils/**',
      ],
    },
  },
});
