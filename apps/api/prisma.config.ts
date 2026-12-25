import { defineConfig } from 'prisma/config';

// The launcher (src/main.ts) always passes an absolute DATABASE_URL. The fallback is only used
// when a developer runs Prisma CLI commands by hand.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DATABASE_URL ?? `file:${import.meta.dirname}/../../data/academy.db`,
  },
});
