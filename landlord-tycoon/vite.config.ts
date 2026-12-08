import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the build works from any subfolder of a static host.
  base: './',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
