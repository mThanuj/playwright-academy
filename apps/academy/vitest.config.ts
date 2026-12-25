import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { name: 'academy', include: ['test/**/*.test.ts'], environment: 'node' },
});
