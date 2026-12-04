import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.{js,jsx}'],
    environment: 'node',
    setupFiles: ['tests/unit/setup.js'],
    testTimeout: 120000,
    hookTimeout: 120000
  },
  esbuild: { jsx: 'automatic' }
});
