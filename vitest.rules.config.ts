import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/.agents/**'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
