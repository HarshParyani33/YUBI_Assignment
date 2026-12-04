import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/shared'),
      '@server': path.resolve(__dirname, 'src/server'),
      '@client': path.resolve(__dirname, 'src/client'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    fileParallelism: false,
    testTimeout: 90000,
    hookTimeout: 60000,
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**'],
  },
});
