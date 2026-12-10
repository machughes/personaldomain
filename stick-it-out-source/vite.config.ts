import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the build works from any folder of a static host.
  base: './',
  build: {
    // The playable game is published as plain HTML, JS and CSS at
    // mccaslinhughes.com/stick-it-out/. That folder holds only build output.
    outDir: '../stick-it-out',
    emptyOutDir: true,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
