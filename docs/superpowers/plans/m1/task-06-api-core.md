# Task 6: API core + launcher

**Goal:** The Express 5 API with Prisma/SQLite persistence: health, curriculum (with learner status),
lessons + lesson progress, exercise read/draft/hints with solution-availability, reference pages,
consistent errors, static SPA hosting, and the `npm start` launcher (migrations, friendly port errors,
graceful shutdown). Grading and progression routers are created empty and mounted for Tasks 9/10.

**Files:**

- Create: `apps/api/prisma.config.ts`, `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<timestamp>_init/migration.sql` (generated)
- Create: `apps/api/src/{config.ts,db.ts,errors.ts,app.ts,lookups.ts,progress.ts,solution-policy.ts,main.ts}`
- Create: `apps/api/src/routes/{index.ts,curriculum.ts,lessons.ts,exercises.ts,reference.ts,grading.ts,progression.ts}`
- Create: `apps/api/vitest.config.ts`, `apps/api/test/helpers.ts`, `apps/api/test/request.ts`
- Create: `scripts/dev.mjs`
- Modify: `apps/api/package.json` (`"generate": "prisma generate"`)
- Test: `apps/api/test/{solution-policy.test.ts,core-routes.test.ts,launcher.test.ts}`

**Interfaces:**

- Consumes: `@academy/shared` DTO schemas; `Curriculum`, `toPublicExercise`, `resolveQuestion`,
  `loadDefaultCurriculum` from `@academy/curriculum`; `loadFixtureCurriculum` from
  `@academy/curriculum/testing` (tests); `createSandbox` from `@academy/sandbox`; `CodeRunner`.
- Produces (Tasks 9, 10 rely on these exact names):
  ```ts
  // app.ts
  export interface AppDeps {
    db: PrismaClient;
    curriculum: Curriculum;
    runner: CodeRunner;
    staticDir?: string;
    now?: () => Date;
    random?: () => number;
  }
  export function createApp(deps: AppDeps): express.Express;
  // errors.ts
  export class HttpError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details?: unknown;
  }
  export const notFound: (what: string) => HttpError; // 404 NOT_FOUND "We couldn't find {what}."
  export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.infer<S>; // 400 VALIDATION_ERROR
  export const errorMiddleware: express.ErrorRequestHandler;
  // lookups.ts
  export function requireLesson(c: Curriculum, id: string): Lesson;
  export function requireExercise(c: Curriculum, id: string): ExerciseDefinition;
  export function requireAssessment(c: Curriculum, id: string): CurriculumAssessment;
  // progress.ts
  export async function ensureLearner(db: PrismaClient): Promise<{ name: string; createdAt: Date }>;
  export async function lessonProgressDto(
    db: PrismaClient,
    lessonId: string,
  ): Promise<LessonProgressDto>;
  export async function exerciseStateDto(
    db: PrismaClient,
    c: Curriculum,
    exerciseId: string,
  ): Promise<ExerciseStateDto>;
  export function quizVariantIndex(attempts: number, variantCount: number): number; // attempts % count
  // solution-policy.ts
  export function solutionAvailability(p: {
    status: ExerciseStatus;
    attempts: number;
    hintsRevealed: number;
    hintCount: number;
  }): SolutionAvailability;
  // routes/grading.ts and routes/progression.ts (empty here, filled by Tasks 9 and 10)
  export function gradingRouter(deps: AppDeps): express.Router;
  export function progressionRouter(deps: AppDeps): express.Router;
  // config.ts
  export interface AcademyConfig {
    host: '127.0.0.1';
    port: number;
    dataDir: string;
    databaseUrl: string;
    staticDir: string;
    repoRoot: string;
  }
  export function loadConfig(env?: NodeJS.ProcessEnv): AcademyConfig;
  // db.ts
  export function createPrisma(databaseUrl: string): PrismaClient;
  export function runMigrations(databaseUrl: string): void; // throws Error with beginner message
  // test/helpers.ts
  export async function createTestContext(opts?: {
    runner?: CodeRunner;
    random?: () => number;
    now?: () => Date;
  }): Promise<{
    app: express.Express;
    db: PrismaClient;
    curriculum: Curriculum;
    cleanup: () => Promise<void>;
  }>;
  export function fakeRunner(fn: (code: string) => Partial<SandboxOutcome>): CodeRunner;
  ```

---

- [ ] **Step 1: Prisma schema, config, migration, generate**

`apps/api/prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "sqlite"
}

/// Single learner per installation (id is always 1).
model Learner {
  id        Int      @id @default(1)
  name      String   @default("Learner")
  createdAt DateTime @default(now())
}

model LessonProgress {
  lessonId      String    @id
  status        String    @default("not-started") // not-started | in-progress | completed
  lastStepIndex Int       @default(0)
  timeSpentSec  Int       @default(0)
  startedAt     DateTime?
  completedAt   DateTime?
  updatedAt     DateTime  @updatedAt
}

model ExerciseProgress {
  exerciseId       String    @id
  status           String    @default("not-started") // not-started | attempted | passed
  attempts         Int       @default(0)
  failedAttempts   Int       @default(0)
  hintsRevealed    Int       @default(0)
  bestScore        Int?
  draftCode        String?
  solutionViewedAt DateTime?
  updatedAt        DateTime  @updatedAt
}

/// One row per graded attempt; the EvaluationResult is stored as JSON in `result`.
model Submission {
  id              String   @id @default(cuid())
  exerciseId      String
  exerciseVersion Int
  source          String // editor | quiz | cli
  payload         String // JSON SubmissionRequest
  status          String // passed | failed | error
  scorePercent    Int
  result          String // JSON EvaluationResult
  createdAt       DateTime @default(now())

  @@index([exerciseId, createdAt])
  @@index([createdAt])
}

model AssessmentAttempt {
  id           String    @id @default(cuid())
  assessmentId String
  seed         Int
  startedAt    DateTime  @default(now())
  submittedAt  DateTime?
  scorePercent Int?
  passed       Boolean?
  answers      String? // JSON AssessmentSubmitRequest
  result       String? // JSON AssessmentResultResponse
  @@index([assessmentId, startedAt])
}
```

`apps/api/prisma.config.ts`:

```ts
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
```

Change `apps/api/package.json` script to `"generate": "prisma generate"`, then run:

```bash
npm run generate -w @academy/api
cd apps/api && DATABASE_URL="file:$(mktemp -d)/init.db" npx prisma migrate dev --name init && cd ../..
```

Expected: `apps/api/prisma/migrations/<timestamp>_init/migration.sql` and `migration_lock.toml` exist;
`apps/api/src/generated/prisma/client.ts` exists. Commit the migrations folder (not `generated`).

- [ ] **Step 2: Config and db**

`apps/api/src/config.ts`:

```ts
import { join, resolve } from 'node:path';

export interface AcademyConfig {
  host: '127.0.0.1';
  port: number;
  dataDir: string;
  databaseUrl: string;
  staticDir: string;
  repoRoot: string;
}

const repoRoot = resolve(import.meta.dirname, '../../..');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AcademyConfig {
  const port = Number(env.ACADEMY_PORT ?? 4400);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `ACADEMY_PORT must be a whole number between 1 and 65535 (got "${env.ACADEMY_PORT}").`,
    );
  }
  const dataDir = resolve(env.ACADEMY_DATA_DIR ?? join(repoRoot, 'data'));
  return {
    host: '127.0.0.1',
    port,
    dataDir,
    databaseUrl: `file:${join(dataDir, 'academy.db')}`,
    staticDir: join(repoRoot, 'apps/academy/dist'),
    repoRoot,
  };
}
```

`apps/api/src/db.ts`:

```ts
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/prisma/client.ts';

export type { PrismaClient };

export function createPrisma(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: databaseUrl }) });
}

const apiRoot = resolve(import.meta.dirname, '..');
const prismaCli = join(
  dirname(createRequire(import.meta.url).resolve('prisma/package.json')),
  'build/index.js',
);

/** Applies committed migrations (prisma migrate deploy). Safe to run on every start. */
export function runMigrations(databaseUrl: string): void {
  const r = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    throw new Error(
      `The academy could not prepare its database.\n${r.stderr || r.stdout}\n` +
        'If this keeps happening, see "Troubleshooting → Database" in docs/LEARNER_GUIDE.md.',
    );
  }
}
```

- [ ] **Step 3: Errors, lookups, solution policy, progress helpers**

`apps/api/src/errors.ts`:

```ts
import type { ErrorRequestHandler } from 'express';
import type { z } from 'zod';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what: string) =>
  new HttpError(404, 'NOT_FOUND', `We couldn't find ${what}.`);

export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    }));
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      details[0]?.message ?? 'The request was not valid.',
      details,
    );
  }
  return parsed.data;
}

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details === undefined ? {} : { details: err.details }),
      },
    });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'The request body was not valid JSON.' } });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'TOO_LARGE', message: 'The request was too large.' } });
    return;
  }
  console.error(err);
  res.status(500).json({
    error: {
      code: 'INTERNAL',
      message:
        'Something went wrong inside the academy. Try again; if it keeps happening, restart it.',
    },
  });
};
```

`apps/api/src/lookups.ts`:

```ts
import type { Curriculum, CurriculumAssessment, ExerciseDefinition } from '@academy/curriculum';
import type { Lesson } from '@academy/shared';
import { notFound } from './errors.ts';

export function requireLesson(c: Curriculum, id: string): Lesson {
  const l = c.lessonById.get(id);
  if (!l) throw notFound(`a lesson called "${id}"`);
  return l;
}
export function requireExercise(c: Curriculum, id: string): ExerciseDefinition {
  const e = c.exerciseById.get(id);
  if (!e) throw notFound(`an exercise called "${id}"`);
  return e;
}
export function requireAssessment(c: Curriculum, id: string): CurriculumAssessment {
  const a = c.assessmentById.get(id);
  if (!a) throw notFound(`an assessment called "${id}"`);
  return a;
}
```

`apps/api/src/solution-policy.ts`:

```ts
import type { ExerciseStatus, SolutionAvailability } from '@academy/shared';

export const SOLUTION_ATTEMPTS = 3;

export function solutionAvailability(p: {
  status: ExerciseStatus;
  attempts: number;
  hintsRevealed: number;
  hintCount: number;
}): SolutionAvailability {
  if (p.status === 'passed') {
    return {
      available: true,
      requiresConfirmation: false,
      reason: 'You solved this exercise, so the reference solution is unlocked.',
    };
  }
  if (p.attempts >= SOLUTION_ATTEMPTS) {
    return {
      available: true,
      requiresConfirmation: true,
      reason: `You have made ${p.attempts} attempts. The solution is available, but one more try often teaches more.`,
    };
  }
  if (p.hintsRevealed >= p.hintCount) {
    return {
      available: true,
      requiresConfirmation: true,
      reason:
        'You have seen every hint. The solution is available, but one more try often teaches more.',
    };
  }
  return {
    available: false,
    requiresConfirmation: false,
    reason: `The solution unlocks after you pass, after ${SOLUTION_ATTEMPTS} attempts (${p.attempts}/${SOLUTION_ATTEMPTS} so far), or after you reveal every hint (${p.hintsRevealed}/${p.hintCount}).`,
  };
}
```

`apps/api/src/progress.ts`:

```ts
import type { Curriculum } from '@academy/curriculum';
import type {
  ExerciseStateDto,
  ExerciseStatus,
  LessonProgressDto,
  LessonStatus,
} from '@academy/shared';
import type { PrismaClient } from './db.ts';
import { requireExercise } from './lookups.ts';
import { solutionAvailability } from './solution-policy.ts';

export async function ensureLearner(db: PrismaClient) {
  return db.learner.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export async function lessonProgressDto(
  db: PrismaClient,
  lessonId: string,
): Promise<LessonProgressDto> {
  const row = await db.lessonProgress.findUnique({ where: { lessonId } });
  return {
    lessonId,
    status: (row?.status ?? 'not-started') as LessonStatus,
    lastStepIndex: row?.lastStepIndex ?? 0,
    timeSpentSec: row?.timeSpentSec ?? 0,
    completedAt: row?.completedAt?.toISOString() ?? null,
  };
}

export async function exerciseStateDto(
  db: PrismaClient,
  c: Curriculum,
  exerciseId: string,
): Promise<ExerciseStateDto> {
  const def = requireExercise(c, exerciseId);
  const row = await db.exerciseProgress.findUnique({ where: { exerciseId } });
  const status = (row?.status ?? 'not-started') as ExerciseStatus;
  const attempts = row?.attempts ?? 0;
  const hintsRevealed = Math.min(row?.hintsRevealed ?? 0, def.hints.length);
  return {
    exerciseId,
    status,
    attempts,
    hintsRevealed: def.hints
      .slice(0, hintsRevealed)
      .map((markdown, index) => ({ index, markdown })),
    draftCode: row?.draftCode ?? null,
    bestScore: row?.bestScore ?? null,
    solution: solutionAvailability({
      status,
      attempts,
      hintsRevealed,
      hintCount: def.hints.length,
    }),
  };
}

export function quizVariantIndex(attempts: number, variantCount: number): number {
  return attempts % variantCount;
}
```

- [ ] **Step 4: Test helpers and failing tests**

`apps/api/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { name: 'api', include: ['test/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000 },
});
```

`apps/api/test/helpers.ts`:

```ts
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFixtureCurriculum } from '@academy/curriculum/testing';
import { createSandbox } from '@academy/sandbox';
import type { CodeRunner, SandboxOutcome } from '@academy/shared';
import { createApp } from '../src/app.ts';
import { createPrisma, runMigrations } from '../src/db.ts';

export async function createTestContext(
  opts: { runner?: CodeRunner; random?: () => number; now?: () => Date } = {},
) {
  const dir = await mkdtemp(join(tmpdir(), 'academy-api-'));
  const databaseUrl = `file:${join(dir, 'test.db')}`;
  runMigrations(databaseUrl);
  const db = createPrisma(databaseUrl);
  const curriculum = loadFixtureCurriculum();
  const app = createApp({
    db,
    curriculum,
    runner: opts.runner ?? createSandbox(),
    random: opts.random ?? (() => 0.5),
    now: opts.now ?? (() => new Date()),
  });
  return {
    app,
    db,
    curriculum,
    cleanup: async () => {
      await db.$disconnect();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export function fakeRunner(fn: (code: string) => Partial<SandboxOutcome>): CodeRunner {
  return {
    run: async (code) => ({ kind: 'ok', logs: [], durationMs: 1, truncated: false, ...fn(code) }),
  };
}
```

`apps/api/test/request.ts` (supertest-style helper over `light-my-request`: drives the Express app
in-process with no listening socket, so the route suites run even where binding a local port is
not allowed):

```ts
import inject from 'light-my-request';

// Supertest-style helper that drives the Express app in-process (no listening socket), so the
// API suite also runs where binding a local port is not allowed.
type Dispatch = Parameters<typeof inject>[0];
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface TestResponse {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read arbitrary JSON shapes
  body: any;
}

class TestRequest implements PromiseLike<TestResponse> {
  readonly #app: Dispatch;
  readonly #method: Method;
  readonly #url: string;
  readonly #headers: Record<string, string> = {};
  #payload: string | undefined;
  #expected: number | undefined;

  constructor(app: Dispatch, method: Method, url: string) {
    this.#app = app;
    this.#method = method;
    this.#url = url;
  }

  set(name: string, value: string): this {
    this.#headers[name.toLowerCase()] = value;
    return this;
  }

  send(body: unknown): this {
    if (typeof body === 'string') {
      this.#payload = body;
    } else {
      this.#payload = JSON.stringify(body);
      this.#headers['content-type'] ??= 'application/json';
    }
    return this;
  }

  expect(status: number): this {
    this.#expected = status;
    return this;
  }

  then<A = TestResponse, B = never>(
    onFulfilled?: ((value: TestResponse) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.#execute().then(onFulfilled, onRejected);
  }

  async #execute(): Promise<TestResponse> {
    const res = await inject(this.#app, {
      method: this.#method,
      url: this.#url,
      headers: this.#headers,
      ...(this.#payload === undefined ? {} : { payload: this.#payload }),
    });
    const isJson = String(res.headers['content-type'] ?? '').includes('application/json');
    const body: unknown = isJson && res.body ? JSON.parse(res.body) : {};
    if (this.#expected !== undefined && res.statusCode !== this.#expected) {
      throw new Error(
        `${this.#method} ${this.#url}: expected status ${this.#expected}, got ${res.statusCode}: ${res.body.slice(0, 500)}`,
      );
    }
    return { status: res.statusCode, headers: res.headers, text: res.body, body };
  }
}

export default function request(app: Dispatch) {
  return {
    get: (url: string) => new TestRequest(app, 'GET', url),
    post: (url: string) => new TestRequest(app, 'POST', url),
    put: (url: string) => new TestRequest(app, 'PUT', url),
    patch: (url: string) => new TestRequest(app, 'PATCH', url),
    delete: (url: string) => new TestRequest(app, 'DELETE', url),
  };
}
```

`apps/api/test/solution-policy.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { solutionAvailability } from '../src/solution-policy.ts';

describe('solutionAvailability', () => {
  it('unlocks without confirmation after passing', () => {
    expect(
      solutionAvailability({ status: 'passed', attempts: 1, hintsRevealed: 0, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: false });
  });
  it('unlocks with confirmation after 3 attempts', () => {
    expect(
      solutionAvailability({ status: 'attempted', attempts: 3, hintsRevealed: 0, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: true });
  });
  it('unlocks with confirmation after all hints', () => {
    expect(
      solutionAvailability({ status: 'attempted', attempts: 1, hintsRevealed: 2, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: true });
  });
  it('stays locked otherwise and explains progress toward unlocking', () => {
    const r = solutionAvailability({
      status: 'attempted',
      attempts: 1,
      hintsRevealed: 1,
      hintCount: 2,
    });
    expect(r.available).toBe(false);
    expect(r.reason).toContain('1/3');
    expect(r.reason).toContain('1/2');
  });
});
```

`apps/api/test/core-routes.test.ts`:

```ts
import request from './request.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CurriculumResponseSchema,
  ExerciseResponseSchema,
  LessonResponseSchema,
} from '@academy/shared';
import { createTestContext } from './helpers.ts';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.cleanup());

describe('health and errors', () => {
  it('reports health and content version', async () => {
    const r = await request(ctx.app).get('/api/health').expect(200);
    expect(r.body).toEqual({ status: 'ok', contentVersion: ctx.curriculum.version });
  });
  it('returns the JSON error envelope for unknown API paths', async () => {
    const r = await request(ctx.app).get('/api/nope').expect(404);
    expect(r.body.error.code).toBe('NOT_FOUND');
  });
  it('rejects invalid JSON with a readable message', async () => {
    const r = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .set('content-type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(r.body.error.code).toBe('INVALID_JSON');
  });
});

describe('curriculum', () => {
  it('lists phases, modules, lessons with statuses and prerequisites', async () => {
    const r = await request(ctx.app).get('/api/curriculum').expect(200);
    const body = CurriculumResponseSchema.parse(r.body);
    const [m1, m2] = body.phases[0]!.modules;
    expect(m1!.lessons.map((l) => [l.id, l.status])).toEqual([
      ['fx-lesson-a', 'not-started'],
      ['fx-lesson-b', 'not-started'],
    ]);
    expect(m1!.assessment).toEqual({
      id: 'fx-assessment-1',
      title: 'Fixture assessment',
      passPercent: 70,
      bestPercent: null,
      passed: false,
    });
    expect(m2!.unmetPrerequisites).toEqual([{ id: 'fx-module-1', title: 'Fixture module 1' }]);
  });
});

describe('lessons and progress', () => {
  it('returns a lesson with its public exercises and neighbours', async () => {
    const r = await request(ctx.app).get('/api/lessons/fx-lesson-b').expect(200);
    const body = LessonResponseSchema.parse(r.body);
    expect(body.module).toEqual({ id: 'fx-module-1', title: 'Fixture module 1' });
    expect(body.exercises.map((e) => e.id)).toEqual(['fx-js-hello']);
    expect(body.previousLessonId).toBe('fx-lesson-a');
    expect(body.nextLessonId).toBe('fx-lesson-c');
    expect(JSON.stringify(r.body)).not.toContain('referenceSolution');
  });

  it('404s for an unknown lesson', async () => {
    const r = await request(ctx.app).get('/api/lessons/nope').expect(404);
    expect(r.body.error.message).toBe('We couldn\'t find a lesson called "nope".');
  });

  it('records start, steps, time, and completion; never downgrades completion', async () => {
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'in-progress', lastStepIndex: 1, timeSpentDeltaSec: 30 })
      .expect(200);
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ timeSpentDeltaSec: 20, lastStepIndex: 99 })
      .expect(200);
    const done = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'completed' })
      .expect(200);
    expect(done.body).toMatchObject({ status: 'completed', lastStepIndex: 1, timeSpentSec: 50 });
    expect(done.body.completedAt).toEqual(expect.any(String));
    const again = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'in-progress' })
      .expect(200);
    expect(again.body.status).toBe('completed');
  });

  it('clamps lastStepIndex to the last step and rejects bad deltas', async () => {
    const r = await request(ctx.app)
      .post('/api/lessons/fx-lesson-c/progress')
      .send({ lastStepIndex: 50 })
      .expect(200);
    expect(r.body.lastStepIndex).toBe(0);
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-c/progress')
      .send({ timeSpentDeltaSec: 61 })
      .expect(400);
  });
});

describe('exercises', () => {
  it('returns a code exercise with empty state and locked solution', async () => {
    const r = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    const body = ExerciseResponseSchema.parse(r.body);
    expect(body.questions).toEqual([]);
    expect(body.state).toMatchObject({
      status: 'not-started',
      attempts: 0,
      hintsRevealed: [],
      draftCode: null,
    });
    expect(body.state.solution.available).toBe(false);
  });

  it('returns quiz questions (variant by attempts) without answers', async () => {
    const r = await request(ctx.app).get('/api/exercises/fx-quiz-a').expect(200);
    const body = ExerciseResponseSchema.parse(r.body);
    expect(body.questions.map((q) => [q.id, q.variantIndex])).toEqual([
      ['fx-q-single', 0],
      ['fx-q-multi', 0],
      ['fx-q-fill', 0],
    ]);
    expect(JSON.stringify(r.body)).not.toMatch(/correct|optionExplanations/);
  });

  it('saves drafts', async () => {
    await request(ctx.app)
      .put('/api/exercises/fx-js-hello/draft')
      .send({ code: 'console.log("draft")' })
      .expect(200);
    const r = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    expect(r.body.state.draftCode).toBe('console.log("draft")');
  });

  it('reveals hints one at a time, then refuses, then unlocks the solution with confirmation', async () => {
    const h1 = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(200);
    expect(h1.body).toEqual({
      hint: { index: 0, markdown: 'Use console.log.' },
      hintsRevealed: 1,
      hintCount: 2,
    });
    const h2 = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(200);
    expect(h2.body.hint.index).toBe(1);
    const none = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(409);
    expect(none.body.error.code).toBe('NO_MORE_HINTS');
    const state = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    expect(state.body.state.solution).toMatchObject({
      available: true,
      requiresConfirmation: true,
    });
  });
});

describe('reference', () => {
  it('lists and returns pages', async () => {
    const list = await request(ctx.app).get('/api/reference').expect(200);
    expect(list.body.pages).toEqual([
      { slug: 'fx-reference', title: 'Fixture reference', summary: 'Reference used by tests.' },
    ]);
    const page = await request(ctx.app).get('/api/reference/fx-reference').expect(200);
    expect(page.body.page.markdown).toContain('Reference text.');
    await request(ctx.app).get('/api/reference/nope').expect(404);
  });
});

describe('persistence across app instances', () => {
  it('keeps progress when a new app is created on the same database', async () => {
    const { createApp } = await import('../src/app.ts');
    const app2 = createApp({
      db: ctx.db,
      curriculum: ctx.curriculum,
      runner: { run: async () => ({ kind: 'ok', logs: [], durationMs: 0, truncated: false }) },
    });
    const r = await request(app2).get('/api/lessons/fx-lesson-a').expect(200);
    expect(r.body.progress.status).toBe('completed');
  });
});
```

`apps/api/test/launcher.test.ts` (real process: `main.ts` with a temp data dir):

```ts
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const main = resolve(import.meta.dirname, '../src/main.ts');
const dirs: string[] = [];
afterAll(async () => Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true }))));

function start(port: number, dataDir: string) {
  const child = spawn(process.execPath, [main], {
    env: { ...process.env, ACADEMY_PORT: String(port), ACADEMY_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  return { child, output: () => output };
}

async function waitFor(fn: () => Promise<boolean>, ms = 30_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out');
}

// Binding a local port is blocked in some sandboxed shells. Skip there with a visible reason, but
// never in CI (GitHub sets CI=true), so CI always exercises the real launcher.
const canListen = await new Promise<boolean>((done) => {
  const probe = createServer();
  probe.once('error', () => done(false));
  probe.listen(0, '127.0.0.1', () => probe.close(() => done(true)));
});
const skipLauncher = !canListen && !process.env.CI;
if (skipLauncher) console.warn('Skipping launcher tests: this shell cannot listen on 127.0.0.1.');

describe.skipIf(skipLauncher)('launcher', () => {
  it('migrates, serves health on 127.0.0.1, and shuts down cleanly on SIGTERM', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-launch-'));
    dirs.push(dataDir);
    const s = start(4491, dataDir);
    await waitFor(async () => (await fetch('http://127.0.0.1:4491/api/health')).ok);
    expect(s.output()).toContain('http://127.0.0.1:4491');
    const exit = new Promise<number | null>((r) => s.child.on('exit', (code) => r(code)));
    s.child.kill('SIGTERM');
    expect(await exit).toBe(0);
  });

  it('explains a port that is already in use', async () => {
    const blocker = createServer().listen(4492, '127.0.0.1');
    await new Promise((r) => blocker.once('listening', r));
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-launch-'));
    dirs.push(dataDir);
    const s = start(4492, dataDir);
    const code = await new Promise<number | null>((r) => s.child.on('exit', (c) => r(c)));
    blocker.close();
    expect(code).toBe(1);
    expect(s.output()).toMatch(/Port 4492 is already in use/);
    expect(s.output()).toMatch(/ACADEMY_PORT/);
  });
});
```

Run: `npx vitest run --project api` → Expected: FAIL (app/routes missing).

- [ ] **Step 5: App and routes**

`apps/api/src/app.ts`:

```ts
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Curriculum } from '@academy/curriculum';
import type { CodeRunner } from '@academy/shared';
import express from 'express';
import type { PrismaClient } from './db.ts';
import { errorMiddleware, notFound } from './errors.ts';
import { apiRouter } from './routes/index.ts';

export interface AppDeps {
  db: PrismaClient;
  curriculum: Curriculum;
  runner: CodeRunner;
  staticDir?: string;
  now?: () => Date;
  random?: () => number;
}

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '200kb' }), apiRouter(deps));
  app.use('/api', (_req, _res, next) => next(notFound('that page of the academy API')));
  if (deps.staticDir && existsSync(join(deps.staticDir, 'index.html'))) {
    const staticDir = deps.staticDir;
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(staticDir, 'index.html')));
  }
  app.use(errorMiddleware);
  return app;
}
```

`apps/api/src/routes/index.ts`:

```ts
import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { curriculumRouter } from './curriculum.ts';
import { exercisesRouter } from './exercises.ts';
import { gradingRouter } from './grading.ts';
import { lessonsRouter } from './lessons.ts';
import { progressionRouter } from './progression.ts';
import { referenceRouter } from './reference.ts';

export function apiRouter(deps: AppDeps): Router {
  const r = Router();
  r.get('/health', (_req, res) => {
    res.json({ status: 'ok', contentVersion: deps.curriculum.version });
  });
  r.use(curriculumRouter(deps));
  r.use(lessonsRouter(deps));
  r.use(exercisesRouter(deps));
  r.use(referenceRouter(deps));
  r.use(gradingRouter(deps));
  r.use(progressionRouter(deps));
  return r;
}
```

`apps/api/src/routes/grading.ts` and `apps/api/src/routes/progression.ts` (Tasks 9/10 fill them):

```ts
import { Router } from 'express';
import type { AppDeps } from '../app.ts';

export function gradingRouter(_deps: AppDeps): Router {
  return Router();
}
```

(and `progressionRouter` likewise).

`apps/api/src/routes/curriculum.ts` behaviour:

- `GET /curriculum`: load all `LessonProgress` rows and all submitted `AssessmentAttempt` rows once.
  For each phase (in order) → its modules (in path order) → map to
  `{ ...moduleSummary, status, lessons: [{ id, order, title, summary, estimatedMinutes, status }], assessment, unmetPrerequisites }`.
  Module `status`: `completed` if every lesson completed; `in-progress` if any lesson is in-progress
  or completed; else `not-started`. `assessment`: `null` when the module has none, else
  `{ id, title, passPercent, bestPercent: max scorePercent of submitted attempts or null, passed: any attempt passed }`.
  `unmetPrerequisites`: prerequisite modules whose lessons are not all completed, as `{ id, title }`.
  Response validated by `CurriculumResponseSchema.parse` before sending (catches contract drift in tests).

`apps/api/src/routes/lessons.ts` behaviour:

- `GET /lessons/:lessonId` → `LessonResponse`: `lesson` (full, from curriculum), `module {id,title}`,
  `progress` (`lessonProgressDto`), `exercises`: `toPublicExercise` of every exercise embedded in the
  lesson's steps (in order of appearance, unique), `unmetPrerequisites` (as above for the lesson's
  module), `previousLessonId`/`nextLessonId` from `curriculum.lessons` order (across modules).
- `POST /lessons/:lessonId/progress` body `LessonProgressUpdateSchema`:
  upsert row; `status: 'in-progress'` → if row is not completed set status `in-progress` and
  `startedAt` if null; `status: 'completed'` → status `completed`, `completedAt` if null, `startedAt`
  if null; `lastStepIndex` → `min(value, steps.length - 1)`; `timeSpentDeltaSec` → increment.
  Completed is never downgraded. Response: `lessonProgressDto`.

`apps/api/src/routes/exercises.ts` behaviour:

- `GET /exercises/:exerciseId` → `{ exercise: toPublicExercise(def), questions, state }` where
  `questions` is `[]` for js-code and, for quizzes, `resolveQuestion(q, quizVariantIndex(state.attempts, q.variants.length))`
  for each question id in order.
- `PUT /exercises/:exerciseId/draft` body `DraftRequestSchema` → upsert `draftCode`; respond `exerciseStateDto`.
- `POST /exercises/:exerciseId/hints/next` → if `hintsRevealed >= hints.length` → 409 `NO_MORE_HINTS`
  "You have already seen every hint for this exercise."; else increment and respond
  `{ hint: { index, markdown }, hintsRevealed, hintCount }`.

`apps/api/src/routes/reference.ts`:

- `GET /reference` → `{ pages: [{ slug, title, summary }] }` in content order.
- `GET /reference/:slug` → `{ page }` or 404 `a reference page called "{slug}"`.

Every route handler is `async`; Express 5 forwards rejections to `errorMiddleware`.
Every handler calls `ensureLearner(deps.db)` once per request **only** in routes that write (cheap
upsert); reads don't need it.

- [ ] **Step 6: Launcher and dev script**

`apps/api/src/main.ts`:

```ts
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CurriculumError, loadDefaultCurriculum } from '@academy/curriculum';
import { createSandbox } from '@academy/sandbox';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createPrisma, runMigrations } from './db.ts';
import { ensureLearner } from './progress.ts';

const fail = (message: string): never => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

let config;
try {
  config = loadConfig();
} catch (e) {
  fail((e as Error).message);
}
const cfg = config!;

let curriculum;
try {
  curriculum = loadDefaultCurriculum();
} catch (e) {
  if (e instanceof CurriculumError) fail(e.message);
  throw e;
}

mkdirSync(cfg.dataDir, { recursive: true });
try {
  runMigrations(cfg.databaseUrl);
} catch (e) {
  fail((e as Error).message);
}

const db = createPrisma(cfg.databaseUrl);
await ensureLearner(db);
const dev = process.env.ACADEMY_DEV === '1';
if (!dev && !existsSync(join(cfg.staticDir, 'index.html'))) {
  console.warn(
    '! The academy website has not been built yet. Run "npm start" (it builds first) or "npm run build".',
  );
}
const app = createApp({
  db,
  curriculum: curriculum!,
  runner: createSandbox(),
  staticDir: dev ? undefined : cfg.staticDir,
});
const server = app.listen(cfg.port, cfg.host);

server.on('listening', () => {
  console.log(
    `\nPlaywright Academy is running.\n\n  Open: http://${cfg.host}:${cfg.port}\n  Progress is saved in: ${cfg.dataDir}\n\nPress Ctrl+C to stop.\n`,
  );
});
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    fail(
      `Port ${cfg.port} is already in use. Another copy of the academy (or another program) may be running.\n` +
        `  Close it, or choose another port, e.g.  ACADEMY_PORT=4401 npm start  (Windows PowerShell: $env:ACADEMY_PORT=4401; npm start)`,
    );
  }
  fail(`The academy server could not start: ${err.message}`);
});

let stopping = false;
const shutdown = () => {
  if (stopping) return;
  stopping = true;
  server.close(() => {
    void db.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
```

(Until Task 7 lands, the default curriculum is empty; the launcher must still start.)

`scripts/dev.mjs`:

```js
// Development: API (auto-restart on change) + Vite dev server with /api proxy.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [
  spawn(process.execPath, ['--watch', 'apps/api/src/main.ts'], {
    stdio: 'inherit',
    env: { ...process.env, ACADEMY_DEV: '1' },
  }),
  spawn(npm, ['run', 'dev', '-w', '@academy/academy'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
];
console.log('\nDev servers starting: UI http://127.0.0.1:5173 (API on :4400)\n');
const stop = () => {
  for (const c of children) c.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const c of children) c.on('exit', (code) => code && code !== 0 && stop());
```

- [ ] **Step 7: Run tests**

Run: `npx vitest run --project api`
Expected: all PASS (launcher test takes ~5–10 s). If your shell cannot listen on 127.0.0.1, the
launcher tests show as skipped with a warning: report that explicitly as "not verified here"; CI
runs them.

- [ ] **Step 8: Lint, format, typecheck, manual start**

Run: `npm run lint && npx prettier --write apps/api scripts && npm run typecheck -w @academy/api`
Then: `ACADEMY_DATA_DIR=$(mktemp -d) ACADEMY_PORT=4499 node apps/api/src/main.ts` in the background,
`curl -s http://127.0.0.1:4499/api/health` → `{"status":"ok","contentVersion":"…"}`, then stop it.
If listening fails with `EPERM` (sandboxed shell), skip this manual start and report it as not
verified here.

- [ ] **Step 9: Commit on your branch**: `git add -A && git commit -m "Add academy API core, persistence, and launcher"`.
