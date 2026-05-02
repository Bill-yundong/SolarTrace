import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'src/**/*.{ts,tsx}',
        '!src/tests/**'
      ],
      exclude: [
        'src/tests/**',
        'src/index.tsx',
        'src/vite-env.d.ts'
      ]
    },
    include: ['src/tests/**/*.test.{ts,tsx}'],
    exclude: ['node_modules']
  }
});
