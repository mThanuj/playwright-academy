# Task 12: End-to-end tests + CI workflow

**Goal:** Playwright tests of the real app (built UI + real API + real sandbox + shipped content)
covering the essential learner journey, including **restart persistence**, plus axe accessibility
checks, and a GitHub Actions workflow running every verification step.

**Files:**
- Create: `tests/e2e/{playwright.config.ts,tsconfig.json,fixtures.ts,helpers.ts}`
- Create: `tests/e2e/{learner-journey.spec.ts,assessment.spec.ts,feedback.spec.ts,accessibility.spec.ts,settings.spec.ts}`
- Create: `.github/workflows/ci.yml`
- Modify: root `package.json` script `typecheck` →
  `"npm run typecheck --workspaces --if-present && tsc --noEmit -p tests/e2e/tsconfig.json"`

**Interfaces:**
- Consumes: the whole app; `loadDefaultCurriculum` from `@academy/curriculum` (to read answer keys —
  tests are trusted code); shipped IDs from Task 7; accessible names from Tasks 5, 8, 11
  (`Continue: {title}`, `Lesson steps` nav, `Code for {title}` editor, `Show hint {n} of {N}`,
  `Check answers`, `Submit`, `Mark lesson complete`, `Start assessment`, `Submit assessment`,
  `Skip to main content`, `data-question-id`/`data-variant-index` on question fieldsets).

---

- [ ] **Step 1: Config, fixtures, helpers**

`tests/e2e/tsconfig.json`:
```json
{ "extends": "../../tsconfig.base.json", "compilerOptions": { "lib": ["ES2024", "DOM"] }, "include": ["."] }
```

`tests/e2e/playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
```

`tests/e2e/fixtures.ts`:
```ts
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test as base } from '@playwright/test';

const repoRoot = resolve(import.meta.dirname, '../..');

export interface AcademyServer {
  url: string;
  restart(): Promise<void>;
  logs(): string;
}

async function start(port: number, dataDir: string, log: string[]): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['apps/api/src/main.ts'], {
    cwd: repoRoot,
    env: { ...process.env, ACADEMY_PORT: String(port), ACADEMY_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (d) => log.push(String(d)));
  child.stderr?.on('data', (d) => log.push(String(d)));
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Academy server exited early:\n${log.join('')}`);
    const ok = await fetch(`http://127.0.0.1:${port}/api/health`).then((r) => r.ok).catch(() => false);
    if (ok) return child;
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill('SIGKILL');
  throw new Error(`Academy server did not become healthy:\n${log.join('')}`);
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = new Promise((r) => child.once('exit', r));
  child.kill('SIGTERM');
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

export const test = base.extend<{ academy: AcademyServer }>({
  academy: async ({}, use, testInfo) => {
    const port = 4410 + testInfo.workerIndex;
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-e2e-'));
    const log: string[] = [];
    let child = await start(port, dataDir, log);
    await use({
      url: `http://127.0.0.1:${port}`,
      restart: async () => {
        await stop(child);
        child = await start(port, dataDir, log);
      },
      logs: () => log.join(''),
    });
    await stop(child);
    if (testInfo.status !== testInfo.expectedStatus) await testInfo.attach('server-log', { body: log.join(''), contentType: 'text/plain' });
    await rm(dataDir, { recursive: true, force: true });
  },
  baseURL: async ({ academy }, use) => use(academy.url),
});
export { expect } from '@playwright/test';
```

`tests/e2e/helpers.ts`:
```ts
import { loadDefaultCurriculum } from '@academy/curriculum';
import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures.ts';

export const curriculum = loadDefaultCurriculum();
const plain = (md: string) => md.replace(/`/g, '').replace(/\*\*/g, '');

/** Answers every question fieldset inside `scope` correctly, using the private answer keys. */
export async function answerCorrectly(scope: Locator) {
  for (const fs of await scope.locator('fieldset[data-question-id]').all()) {
    const id = (await fs.getAttribute('data-question-id'))!;
    const v = Number(await fs.getAttribute('data-variant-index'));
    const q = curriculum.questionById.get(id)!;
    const key = curriculum.keyByQuestionId.get(id)!.variants[v]!;
    if (q.kind === 'single' || q.kind === 'multi') {
      for (const optionId of key.correct) {
        const text = q.variants[v]!.options!.find((o) => o.id === optionId)!.text;
        await fs.getByLabel(plain(text), { exact: true }).check();
      }
    } else if (q.kind === 'fill-in') {
      await fs.getByRole('textbox', { name: 'Your answer' }).fill(key.correct[0]!);
    } else {
      await fs.getByRole('textbox', { name: /What will be printed/ }).fill(key.correct[0]!);
    }
  }
}

export async function goToStep(page: Page, name: RegExp) {
  await page.getByRole('navigation', { name: 'Lesson steps' }).getByRole('button', { name }).first().click();
}

/** Replaces the code in a Monaco editor found by its accessible name. */
export async function setCode(page: Page, editorName: string, code: string) {
  const editor = page.getByRole('textbox', { name: editorName });
  await expect(editor).toBeAttached();
  await editor.focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
}
```

- [ ] **Step 2: Specs**

`tests/e2e/learner-journey.spec.ts`:
```ts
import { answerCorrectly, goToStep, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test('a new learner completes a lesson, fails then passes an exercise with a hint, and keeps progress after a restart', async ({ page, academy }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Playwright Academy' })).toBeVisible();
  await page.getByRole('link', { name: /^Continue: Welcome/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome');

  await goToStep(page, /Guided practice/);
  const quiz = page.getByRole('region', { name: /Exercise:/ }).first();
  await answerCorrectly(quiz);
  await quiz.getByRole('button', { name: 'Check answers' }).click();
  await expect(quiz.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  await goToStep(page, /Apply/);
  await page.getByRole('button', { name: 'Mark lesson complete' }).click();
  await expect(page.getByText('Lesson complete')).toBeVisible();

  await page.goto('/lessons/first-program');
  await goToStep(page, /Guided practice: Your first program/);
  await setCode(page, 'Code for Say hello', 'console.log("hello, playwright!");');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: /^Not yet: 0%/ })).toBeVisible();
  await expect(page.getByText(/Check capital letters/)).toBeVisible();
  await page.getByRole('button', { name: 'Show hint 1 of 3' }).click();
  await expect(page.getByText('Hint 1')).toBeVisible();
  await setCode(page, 'Code for Say hello', 'console.log("Hello, Playwright!");');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  await academy.restart();

  await page.goto('/');
  await expect(page.getByText(/1 of 5 lessons/)).toBeVisible();
  const recent = page.getByRole('region', { name: 'Recent submissions' });
  await expect(recent.getByRole('row')).toHaveCount(4); // header + quiz + 2 code submissions
  await page.goto('/lessons/first-program');
  await goToStep(page, /Guided practice: Your first program/);
  await expect(page.getByText('Passed', { exact: true }).first()).toBeVisible();
  await page.goto('/curriculum');
  await expect(page.getByRole('listitem').filter({ hasText: 'Welcome' }).getByText('Completed')).toBeVisible();
});
```
(Sections use `<section aria-labelledby>`, which gives them the `region` role with the heading as
name. If the dashboard counts differ because Task 5 phrased text differently, align the test with
the copy specified in Task 5, not the other way round.)

`tests/e2e/assessment.spec.ts`:
```ts
import { answerCorrectly, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test('passes the module assessment, then retakes and fails it, with history kept', async ({ page }) => {
  await page.goto('/assessments/getting-started-assessment');
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await answerCorrectly(page.getByRole('main'));
  await setCode(page, 'Code for Print a setup checklist', 'console.log("Checklist:");\nconsole.log("- Node.js installed");\nconsole.log("- First program written");');
  await page.getByRole('button', { name: 'Submit assessment' }).click();
  await expect(page.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  await page.getByRole('button', { name: 'Retake assessment' }).click();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Submit assessment' }).click();
  const confirm = page.getByRole('dialog');
  if (await confirm.isVisible()) await confirm.getByRole('button', { name: /Submit/ }).click();
  await expect(page.getByRole('heading', { name: /^Not yet passed/ })).toBeVisible();
  await expect(page.getByText('Not correct').first()).toBeVisible();

  await page.goto('/results');
  await expect(page.getByRole('region', { name: 'Assessment attempts' }).getByRole('row')).toHaveCount(3);
});
```

`tests/e2e/feedback.spec.ts`:
```ts
import { goToStep, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('/lessons/first-program');
});

test('runs a lesson example in the sandbox', async ({ page }) => {
  await goToStep(page, /Observe/);
  await page.getByRole('button', { name: 'Run example' }).first().click();
  await expect(page.getByText('Hello, Playwright!').last()).toBeVisible();
});

test('explains an infinite loop and a syntax error', async ({ page }) => {
  await goToStep(page, /Guided practice: Your first program/);
  await setCode(page, 'Code for Say hello', 'while (true) {}');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText(/ran for more than 3 seconds/)).toBeVisible({ timeout: 20_000 });
  await setCode(page, 'Code for Say hello', 'console.log("Hello');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText(/SyntaxError/)).toBeVisible();
  await expect(page.getByText(/quote that was opened but not closed/)).toBeVisible();
});
```

`tests/e2e/accessibility.spec.ts`:
```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.ts';

const pages = ['/', '/curriculum', '/lessons/welcome', '/lessons/terminal-basics?step=3', '/lessons/first-program?step=5', '/assessments/getting-started-assessment', '/results', '/reference', '/reference/glossary', '/settings'];

for (const theme of ['light', 'dark'] as const) {
  for (const path of pages) {
    test(`${path} has no serious accessibility violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('academy-theme', t), theme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).exclude('.monaco-editor').analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
}

test('keyboard users can skip to the main content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});
```
(Monaco is excluded from axe because its internals are third-party; its accessible name is
asserted by the editor tests via `getByRole('textbox', { name })`.)

`tests/e2e/settings.spec.ts`:
```ts
import { expect, test } from './fixtures.ts';

test('theme choice persists across reloads', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Dark').check();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('renaming and resetting progress', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Your name').fill('Sam');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.goto('/lessons/welcome');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back, Sam');
  await page.goto('/settings');
  const reset = page.getByRole('button', { name: /Reset progress/ });
  await expect(reset).toBeDisabled();
  await page.getByLabel('Type RESET to confirm').fill('RESET');
  await reset.click();
  await expect(page.getByText('Your progress was reset.')).toBeVisible();
});
```
(Visiting a lesson marks it in-progress, which switches the dashboard greeting to "Welcome back".)

- [ ] **Step 3: CI workflow**

`.github/workflows/ci.yml`:
```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run format:check
      - run: npm run typecheck
      - run: npm test
      - run: npm run content:check
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
      - if: failure()
        uses: actions/upload-artifact@v7
        with:
          name: playwright-report
          path: |
            tests/e2e/playwright-report
            tests/e2e/test-results
          retention-days: 14
```

- [ ] **Step 4: Run locally**

Run: `npx playwright install chromium && npm run test:e2e`
Expected: all specs pass. On failure use superpowers:systematic-debugging: open the trace
(`npx playwright show-trace <path>`), check the attached server log, and fix the app (or the test
only if the test contradicts the copy specified in Tasks 5/8/11).
If the shell cannot listen on 127.0.0.1 (`listen EPERM`, seen in the sandboxed agent shells), do
not fake or skip silently: still run `npx playwright test --list -c tests/e2e/playwright.config.ts`
(proves the specs compile and are discovered), report the e2e run as **not verified here**, and
the controller verifies it through CI (Task 14) and the user's own run.

- [ ] **Step 5:** `npm run typecheck && npx eslint tests && npx prettier --write tests .github` → clean.
- [ ] **Step 6: Commit on your branch**: `git add -A && git commit -m "Add end-to-end tests and CI workflow"`.
