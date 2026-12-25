# Task 5: Academy UI shell

**Goal:** The React app skeleton: Vite + Tailwind + router, accessible layout with light/dark/system
theme, a typed API client, and the Dashboard, Curriculum, Settings and Not Found pages, all built
against the shared API contracts (the API itself is built in parallel in Tasks 6/10).

**Before writing UI code:** invoke the `anthropic-frontend-design:frontend-design` skill for visual
direction, within these fixed constraints: calm, professional learning tool (no gamification,
no confetti, no mascots); system font stack for text, `ui-monospace, SFMono-Regular, Menlo,
Consolas, monospace` for code; one accent colour; WCAG AA contrast (≥ 4.5:1 text) in BOTH themes;
visible focus rings; generous line height (1.6) and max line length ~72ch for lesson prose.
Do not imitate Playwright's or any product's branding.

**Files:**

- Create: `apps/academy/{index.html,vite.config.ts,vitest.config.ts}`
- Create: `apps/academy/src/{main.tsx,router.tsx,styles.css}`
- Create: `apps/academy/src/api/{client.ts,useApi.ts}`
- Create: `apps/academy/src/theme/{theme.ts,ThemeToggle.tsx}`
- Create: `apps/academy/src/components/{Layout.tsx,PageHeader.tsx,ProgressBar.tsx,StatusBadge.tsx,LevelBadge.tsx,States.tsx,Markdown.tsx}`
- Create: `apps/academy/src/pages/{DashboardPage.tsx,CurriculumPage.tsx,SettingsPage.tsx,NotFoundPage.tsx,PlaceholderRoutes.tsx}`
- Test: `apps/academy/test/{client.test.ts,theme.test.ts}`

**Interfaces:**

- Consumes: response/request schemas + types from `@academy/shared` (Task 1). Endpoints (built by
  Tasks 6, 9, 10): see the `api` object below; paths are authoritative.
- Produces (used by Tasks 8 and 11):
  ```ts
  // api/client.ts
  export class ApiError extends Error { readonly status: number; readonly code: string; readonly details?: unknown }
  export const api: { ...methods listed in Step 3 };
  // api/useApi.ts
  export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[]):
    { data: T | undefined; error: ApiError | undefined; loading: boolean; reload: () => void; setData: (t: T) => void };
  // components
  export function Markdown(props: { children: string; className?: string }): JSX.Element;
  export function LoadingState(props: { label?: string }): JSX.Element;
  export function ErrorState(props: { error: ApiError; onRetry?: () => void }): JSX.Element;
  export function EmptyState(props: { title: string; children?: React.ReactNode }): JSX.Element;
  export function PageHeader(props: { title: string; description?: string; children?: React.ReactNode }): JSX.Element;
  export function ProgressBar(props: { value: number; label: string }): JSX.Element;   // value 0..100, role="progressbar"
  export function StatusBadge(props: { status: 'not-started' | 'in-progress' | 'completed' | 'attempted' | 'passed' | 'failed' | 'error' }): JSX.Element;
  export function LevelBadge(props: { level: CompetencyLevel }): JSX.Element;
  // theme/theme.ts
  export type ThemePreference = 'light' | 'dark' | 'system';
  export function resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): 'light' | 'dark';
  export function readThemePreference(): ThemePreference;   // localStorage 'academy-theme', default 'system'
  export function applyTheme(pref: ThemePreference): void;   // toggles 'dark' class on <html>, saves pref
  export function useTheme(): { preference: ThemePreference; resolved: 'light' | 'dark'; setPreference: (p: ThemePreference) => void };
  ```
- Routes registered here: `/`, `/curriculum`, `/settings`, `*`. Tasks 8 and 11 add their routes by
  editing ONLY `src/pages/PlaceholderRoutes.tsx` (exports `extraRoutes: RouteObject[]`, initially
  `[]`), never `router.tsx`. Task 8 owns `/lessons/:lessonId`; Task 11 owns `/assessments/:assessmentId`,
  `/results`, `/results/:submissionId`, `/results/assessments/:attemptId`, `/reference`, `/reference/:slug`.
  To avoid both tasks editing PlaceholderRoutes.tsx, it imports `lessonRoutes` from
  `src/pages/lesson/routes.tsx` and `assessmentRoutes` from `src/pages/assessment/routes.tsx`;
  create both files here exporting `[]`.
- Nav links (in this order): Dashboard `/`, Curriculum `/curriculum`, Results `/results`,
  Reference `/reference`, Settings `/settings`. Results and Reference routes arrive in Task 11 (same
  milestone, so no "coming soon" ever ships).

---

- [ ] **Step 1: Build config and entry**

`apps/academy/vite.config.ts`:

```ts
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:4400' } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
```

`apps/academy/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { name: 'academy', include: ['test/**/*.test.ts'], environment: 'node' },
});
```

`apps/academy/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Playwright Academy</title>
    <script>
      // Apply the saved theme before first paint to avoid a flash.
      (function () {
        var pref = localStorage.getItem('academy-theme') || 'system';
        var dark =
          pref === 'dark' ||
          (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        if (dark) document.documentElement.classList.add('dark');
      })();
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`apps/academy/src/styles.css` must start with:

```css
@import 'tailwindcss';
@custom-variant dark (&:where(.dark, .dark *));
```

followed by `@theme` tokens chosen with the frontend-design skill (colours for surface, text,
muted text, border, accent, success, warning, danger in light and dark), base styles for
`:focus-visible` (2px accent outline, 2px offset), and `.prose-academy` styles for rendered Markdown
(headings, lists, inline code, code blocks with horizontal scroll, tables, blockquotes).

`apps/academy/src/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './router.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
```

`apps/academy/src/router.tsx`:

```tsx
import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { CurriculumPage } from './pages/CurriculumPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { extraRoutes } from './pages/PlaceholderRoutes.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'curriculum', element: <CurriculumPage /> },
      { path: 'settings', element: <SettingsPage /> },
      ...extraRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
```

`apps/academy/src/pages/PlaceholderRoutes.tsx`:

```tsx
import type { RouteObject } from 'react-router';
import { assessmentRoutes } from './assessment/routes.tsx';
import { lessonRoutes } from './lesson/routes.tsx';

export const extraRoutes: RouteObject[] = [...lessonRoutes, ...assessmentRoutes];
```

`apps/academy/src/pages/lesson/routes.tsx` and `apps/academy/src/pages/assessment/routes.tsx`:

```tsx
import type { RouteObject } from 'react-router';
export const lessonRoutes: RouteObject[] = []; // (assessmentRoutes in the other file)
```

- [ ] **Step 2: Write failing client and theme tests**

`apps/academy/test/client.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../src/api/client.ts';

afterEach(() => vi.unstubAllGlobals());

const respond = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
    ),
  );

describe('api client', () => {
  it('parses a valid response', async () => {
    respond(200, { status: 'ok', contentVersion: 'abc' });
    await expect(api.health()).resolves.toEqual({ status: 'ok', contentVersion: 'abc' });
  });

  it('sends JSON bodies to the right path and method', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            lessonId: 'l',
            status: 'in-progress',
            lastStepIndex: 1,
            timeSpentSec: 0,
            completedAt: null,
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    await api.updateLessonProgress('l', { lastStepIndex: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/lessons/l/progress',
      expect.objectContaining({ method: 'POST', body: '{"lastStepIndex":1}' }),
    );
  });

  it('turns the error envelope into ApiError', async () => {
    respond(404, { error: { code: 'NOT_FOUND', message: "We couldn't find that lesson." } });
    const err = await api.lesson('nope').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: "We couldn't find that lesson.",
    });
  });

  it('explains a network failure in beginner terms', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const err = (await api.health().catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('NETWORK');
    expect(err.message).toMatch(/npm start/);
  });

  it('rejects a response that does not match the contract', async () => {
    respond(200, { status: 'nope' });
    const err = (await api.health().catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('BAD_RESPONSE');
  });
});
```

`apps/academy/test/theme.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../src/theme/theme.ts';

describe('resolveTheme', () => {
  it.each([
    ['light', false, 'light'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ] as const)('%s with systemDark=%s → %s', (pref, systemDark, expected) => {
    expect(resolveTheme(pref, systemDark)).toBe(expected);
  });
});
```

Run: `npx vitest run --project academy` → Expected: FAIL (modules missing).

- [ ] **Step 3: API client**

`apps/academy/src/api/client.ts`:

```ts
import {
  ApiErrorSchema,
  AssessmentAttemptListResponseSchema,
  AssessmentResponseSchema,
  AssessmentResultResponseSchema,
  AssessmentStartResponseSchema,
  CurriculumResponseSchema,
  DashboardResponseSchema,
  ExerciseResponseSchema,
  ExerciseStateDtoSchema,
  HealthResponseSchema,
  HintResponseSchema,
  LearnerResponseSchema,
  LessonProgressDtoSchema,
  LessonResponseSchema,
  ReferenceListResponseSchema,
  ReferencePageResponseSchema,
  RunResponseSchema,
  SolutionResponseSchema,
  SubmissionDetailResponseSchema,
  SubmissionListResponseSchema,
  SubmissionResponseSchema,
  type AssessmentSubmitRequest,
  type LessonProgressUpdate,
  type SubmissionRequest,
} from '@academy/shared';
import { z } from 'zod';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<S extends z.ZodType>(
  schema: S,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<z.infer<S>> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? {} : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK',
      "Can't reach the academy server. Is `npm start` still running in your terminal?",
    );
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(body);
    if (parsed.success)
      throw new ApiError(
        res.status,
        parsed.data.error.code,
        parsed.data.error.message,
        parsed.data.error.details,
      );
    throw new ApiError(
      res.status,
      'UNKNOWN',
      `The academy server answered with status ${res.status}.`,
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(
      res.status,
      'BAD_RESPONSE',
      'The academy server sent an unexpected answer. Try reloading the page.',
    );
  return parsed.data;
}

const enc = encodeURIComponent;
const OkSchema = z.object({ ok: z.literal(true) });

export const api = {
  health: () => request(HealthResponseSchema, '/health'),
  curriculum: () => request(CurriculumResponseSchema, '/curriculum'),
  lesson: (id: string) => request(LessonResponseSchema, `/lessons/${enc(id)}`),
  updateLessonProgress: (id: string, body: LessonProgressUpdate) =>
    request(LessonProgressDtoSchema, `/lessons/${enc(id)}/progress`, { method: 'POST', body }),
  exercise: (id: string) => request(ExerciseResponseSchema, `/exercises/${enc(id)}`),
  saveDraft: (id: string, code: string) =>
    request(ExerciseStateDtoSchema, `/exercises/${enc(id)}/draft`, {
      method: 'PUT',
      body: { code },
    }),
  nextHint: (id: string) =>
    request(HintResponseSchema, `/exercises/${enc(id)}/hints/next`, { method: 'POST', body: {} }),
  run: (code: string) => request(RunResponseSchema, '/run', { method: 'POST', body: { code } }),
  submit: (id: string, body: SubmissionRequest) =>
    request(SubmissionResponseSchema, `/exercises/${enc(id)}/submissions`, {
      method: 'POST',
      body,
    }),
  solution: (id: string, confirm: boolean) =>
    request(
      SolutionResponseSchema,
      `/exercises/${enc(id)}/solution${confirm ? '?confirm=true' : ''}`,
    ),
  submissions: (params: { exerciseId?: string; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.exerciseId) q.set('exerciseId', params.exerciseId);
    if (params.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return request(SubmissionListResponseSchema, `/submissions${qs ? `?${qs}` : ''}`);
  },
  submission: (id: string) => request(SubmissionDetailResponseSchema, `/submissions/${enc(id)}`),
  assessment: (id: string) => request(AssessmentResponseSchema, `/assessments/${enc(id)}`),
  startAssessment: (id: string) =>
    request(AssessmentStartResponseSchema, `/assessments/${enc(id)}/attempts`, {
      method: 'POST',
      body: {},
    }),
  submitAssessment: (attemptId: string, body: AssessmentSubmitRequest) =>
    request(AssessmentResultResponseSchema, `/assessments/attempts/${enc(attemptId)}/submit`, {
      method: 'POST',
      body,
    }),
  assessmentAttempts: () => request(AssessmentAttemptListResponseSchema, '/assessment-attempts'),
  assessmentAttempt: (attemptId: string) =>
    request(AssessmentResultResponseSchema, `/assessments/attempts/${enc(attemptId)}`),
  dashboard: () => request(DashboardResponseSchema, '/dashboard'),
  learner: () => request(LearnerResponseSchema, '/learner'),
  updateLearner: (name: string) =>
    request(LearnerResponseSchema, '/learner', { method: 'PATCH', body: { name } }),
  resetLearner: () =>
    request(OkSchema, '/learner/reset', { method: 'POST', body: { confirm: 'RESET' } }),
  referenceList: () => request(ReferenceListResponseSchema, '/reference'),
  referencePage: (slug: string) => request(ReferencePageResponseSchema, `/reference/${enc(slug)}`),
};
```

`apps/academy/src/api/useApi.ts`:

```ts
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './client.ts';

export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(undefined);
    load()
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', String(e)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass explicit deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}
```

- [ ] **Step 4: Theme**

`apps/academy/src/theme/theme.ts`:

```ts
import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
const KEY = 'academy-theme';

export function resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemPrefersDark ? 'dark' : 'light') : pref;
}

export function readThemePreference(): ThemePreference {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function applyTheme(pref: ThemePreference): void {
  localStorage.setItem(KEY, pref);
  document.documentElement.classList.toggle('dark', resolveTheme(pref, systemDark()) === 'dark');
}

export function useTheme() {
  const [preference, setPref] = useState<ThemePreference>(readThemePreference);
  const [resolved, setResolved] = useState(() => resolveTheme(readThemePreference(), systemDark()));
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (preference === 'system') {
        applyTheme('system');
        setResolved(resolveTheme('system', mq.matches));
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [preference]);
  const setPreference = useCallback((p: ThemePreference) => {
    applyTheme(p);
    setPref(p);
    setResolved(resolveTheme(p, systemDark()));
    window.dispatchEvent(new CustomEvent('academy-theme-change'));
  }, []);
  return { preference, resolved, setPreference };
}
```

Components that need the resolved theme (Monaco in Task 8) listen to `academy-theme-change` or read
`document.documentElement.classList.contains('dark')`.

`ThemeToggle.tsx`: a single button in the header labelled by its action, cycling
light → dark → system, `aria-label="Theme: <current>. Change theme"`, showing an icon + visible text
on wide screens. Settings page has the full radio group.

- [ ] **Step 5: Shared components and layout**

Requirements (implement with Tailwind; names and props from Interfaces):

- `Layout`: first focusable element is a skip link "Skip to main content" → `#main`; `<header>` with
  site name "Playwright Academy" (link to `/`), `<nav aria-label="Main">` with the five links
  (use `NavLink`, active link gets `aria-current="page"` automatically), ThemeToggle; `<main id="main"
tabIndex={-1}>` rendering `<Outlet />`; on route change move focus to `#main` and update
  `document.title` is done by each page via `PageHeader` (`useEffect` sets `${title} · Playwright Academy`).
  Below 768px the nav collapses behind a "Menu" button with `aria-expanded` and `aria-controls`.
  Footer line: "Runs entirely on your computer. Your progress is saved in the data folder."
- `Markdown`: `react-markdown` + `remark-gfm`, wrapper `div.prose-academy`; links starting with
  `http` open in a new tab with `rel="noreferrer"` and a visually-hidden "(opens in a new tab)";
  headings inside content render one level lower than written (h2→h3, h3→h4) so the page `h1` stays unique.
- `States`: `LoadingState` (`role="status"`, text "Loading…" or label), `ErrorState`
  (`role="alert"`, shows `error.message`, "Try again" button when `onRetry`), `EmptyState`.
- `ProgressBar`: `role="progressbar"` with `aria-valuenow`, `aria-valuemin=0`, `aria-valuemax=100`,
  `aria-label`; visible percentage text.
- `StatusBadge`/`LevelBadge`: text + colour (never colour alone). Labels: Not started, In progress,
  Completed, Attempted, Passed, Not yet passed (for `failed`), Error; levels: Not started,
  Introduced, Practicing, Proficient, Mastered.

- [ ] **Step 6: Pages**

- `DashboardPage` (`api.dashboard()`): `PageHeader` "Welcome back, {learnerName}" (or "Welcome to
  Playwright Academy" when no lessons started). Sections, each an `<section aria-labelledby>` with an
  `h2`:
  1. "Your progress": `ProgressBar` label "Lessons completed" value `overall.percent`, plus text
     "{lessonsCompleted} of {lessonsTotal} lessons · {exercisesPassed} of {exercisesTotal} exercises passed".
  2. "Continue learning": if `continueLesson`, a primary link styled as a button with accessible
     name `Continue: {title}` → `/lessons/{lessonId}`, showing module title; else "You have completed
     every lesson. Review any lesson from the Curriculum."
  3. "Recommended next": list of `recommendations` (title link + reason). Link targets: lesson →
     `/lessons/{id}`; exercise → `/lessons/{lessonId}`; module → `/curriculum#{id}`; reference →
     `/reference/{id}`. Empty: "Recommendations appear after you start practising."
  4. "Competencies": list of competency title + `LevelBadge`.
  5. "Areas to practise": `weakAreas` (title + reason); empty: "No weak areas right now."
  6. "Recent submissions": table (Exercise, Result, Score, When) linking to `/results/{id}`; empty:
     "You haven't submitted any exercises yet."
  7. "Assessments": `upcomingAssessments` with "Ready to take" / "Finish the module's lessons first
     (you can still take it)" and best score; links to `/assessments/{id}`.
- `CurriculumPage` (`api.curriculum()`): `PageHeader` "Curriculum" with description "Follow the path
  in order, or jump to anything. Nothing is locked." For each phase an `h2`; each module a card
  (`id={module.id}` anchor, `h3` title, summary, objectives list, "About {estimatedMinutes} min",
  `StatusBadge`), an unmet-prerequisites note "Recommended first: {titles}" when non-empty, the
  ordered lesson list (number, title link → `/lessons/{id}`, minutes, `StatusBadge`), and an
  assessment row (title link → `/assessments/{id}`, pass mark, best score or "Not taken", "Passed" badge).
- `SettingsPage`: "Your name" form (`api.learner()`, `api.updateLearner`) with a labelled input and
  Save button and a polite status message "Saved."; "Theme" radio group (Light, Dark, Match my
  computer) using `useTheme`; "Reset progress" section explaining it deletes all progress and
  attempts, a text input labelled "Type RESET to confirm", and a danger button enabled only when the
  input equals `RESET`; after reset show "Your progress was reset." and a link to the Dashboard.
- `NotFoundPage`: "Page not found" + link to the Dashboard.

All pages: `LoadingState` while loading, `ErrorState` with retry on error.

- [ ] **Step 7: Verify**

Run: `npx vitest run --project academy && npm run typecheck -w @academy/academy && npm run build && npx eslint apps/academy && npx prettier --write apps/academy`
Expected: tests PASS; typecheck clean; `apps/academy/dist/index.html` exists; lint clean.

Manual smoke (optional, no API yet): `npm run dev -w @academy/academy`, open
`http://127.0.0.1:5173/settings`, check theme switching, skip link (Tab once), and that Dashboard
shows the network `ErrorState` message mentioning `npm start`.

- [ ] **Step 8: Commit on your branch**: `git add -A && git commit -m "Add academy UI shell, dashboard, curriculum and settings pages"`.
