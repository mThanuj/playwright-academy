# Task 11: Assessment, Results, and Reference UI

**Goal:** The module assessment flow (start → answer seeded questions and a code task → submit →
per-item explanations → retake), attempt history and full evaluation reports, and the reference
library.

**Files (all under `apps/academy/src/`):**
- Modify: `pages/assessment/routes.tsx` → `assessmentRoutes` with:
  `assessments/:assessmentId` → `AssessmentPage`, `results` → `ResultsPage`,
  `results/:submissionId` → `SubmissionReportPage`, `results/assessments/:attemptId` → `AssessmentAttemptPage`,
  `reference` → `ReferenceListPage`, `reference/:slug` → `ReferencePageView`.
- Create: `pages/assessment/{AssessmentPage.tsx,AssessmentResultView.tsx,AssessmentAttemptPage.tsx}`
- Create: `pages/results/{ResultsPage.tsx,SubmissionReportPage.tsx}`, `pages/reference/{ReferenceListPage.tsx,ReferencePageView.tsx}`
- Create: `lib/format.ts` + test `apps/academy/test/format.test.ts`

**Interfaces:**
- Consumes: Task 5 (`api`, `useApi`, `Markdown`, `PageHeader`, `StatusBadge`, states) and Task 8
  (`CodeEditor`, `QuestionField`, `ResultPanel`) exports exactly as declared there.
- Produces: `lib/format.ts`:
  ```ts
  export function formatDateTime(iso: string, locale?: string): string;   // e.g. "25 Dec 2026, 14:05"
  export function formatRelative(iso: string, now?: Date): string;        // "just now", "5 minutes ago", "yesterday", or date
  export function formatPercent(n: number | null): string;                 // null → "—", 87 → "87%"
  ```

## `lib/format.ts` (TDD)

`apps/academy/test/format.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatPercent, formatRelative } from '../src/lib/format.ts';

describe('format', () => {
  const now = new Date('2026-12-25T12:00:00Z');
  it.each([
    ['2026-12-25T11:59:40Z', 'just now'],
    ['2026-12-25T11:55:00Z', '5 minutes ago'],
    ['2026-12-25T11:59:00Z', '1 minute ago'],
    ['2026-12-25T09:00:00Z', '3 hours ago'],
    ['2026-12-24T10:00:00Z', 'yesterday'],
  ])('formatRelative(%s) = %s', (iso, expected) => {
    expect(formatRelative(iso, now)).toBe(expected);
  });
  it('falls back to a date after two days', () => {
    expect(formatRelative('2026-12-01T10:00:00Z', now)).toMatch(/2026/);
  });
  it('formats percentages', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(87)).toBe('87%');
  });
});
```
Implement with `Intl.DateTimeFormat` (`dateStyle: 'medium', timeStyle: 'short'`) for absolute dates.

## Pages

**AssessmentPage** (`/assessments/:assessmentId`, `api.assessment(id)`):
- Overview: `PageHeader` = assessment title, description "Module: {moduleTitle}"; facts list:
  "{questionCount} questions and {exerciseCount} coding task(s)", "Pass mark: {passPercent}%",
  "Best score: {formatPercent(bestPercent)}", "Passed" badge if passed. Explanation paragraph:
  "Assessments check what you can do without hints. Questions may differ each time you take it.
  You can retake it as often as you like; every attempt is saved."
- Attempt history table (Started, Score, Result) linking to `/results/assessments/{attemptId}`.
- **Start assessment** / **Retake assessment** button → `api.startAssessment(id)` → attempt view:
  - Each question via `QuestionField` (fieldsets carry `data-question-id`/`data-variant-index`).
  - Each coding task: heading, prompt (`Markdown`), criteria list, `CodeEditor` (starter code;
    label "Code for {title}"), a **Run** button (`api.run`) with `RunOutput`. No hints, no solution.
  - **Submit assessment**: if any question is unanswered or a code task is unchanged from starter,
    a confirm dialog "You haven't answered {n} item(s). Submit anyway?"; then
    `api.submitAssessment(attemptId, { answers, code })`. Unsaved-progress warning: register
    `beforeunload` while an attempt is open and not submitted.
- After submit (and on `AssessmentAttemptPage`), render `AssessmentResultView`.

**AssessmentResultView** (`props: { result: AssessmentResultResponse }`):
- Heading "Passed: {scorePercent}%" or "Not yet passed: {scorePercent}% (pass mark {passPercent}%)";
  focus moves to it on mount.
- Per item, in order: number, title, "Correct"/"Not correct" (text + icon), points "{earned} of
  {possible}", `feedback`, `explanation` (Markdown). Code items also render `ResultPanel` with the
  item's `result`.
- Recommendations (same link rules as the Dashboard) and buttons **Retake assessment** and
  **Back to the curriculum**.

**AssessmentAttemptPage** (`/results/assessments/:attemptId`, `api.assessmentAttempt`): `PageHeader`
"Assessment attempt" + `AssessmentResultView`; a 409 `NOT_SUBMITTED` error shows "This attempt was
started but not submitted." with a link to the assessment.

**ResultsPage** (`/results`): `PageHeader` "Results" + description "Every exercise submission and
assessment attempt you have made." Two sections:
- "Exercise submissions" (`api.submissions({ limit: 100 })`): table Exercise (link to lesson
  `/lessons/{lessonId}` when present), Result (`StatusBadge`), Score, When (`formatRelative`, with
  `title` = absolute), "Report" link → `/results/{id}`. Empty: "No submissions yet. Exercises are inside lessons."
- "Assessment attempts" (`api.assessmentAttempts()`): table Assessment, Score, Result, When,
  "Details" link. Empty: "No assessment attempts yet."

**SubmissionReportPage** (`/results/:submissionId`, `api.submission`): `PageHeader` "Report:
{exerciseTitle}" + "Submitted {formatDateTime}". Sections: Summary (status, score, score breakdown
table Category/Earned/Possible), `ResultPanel` (without the "full report" link), "Your submission":
read-only `CodeEditor` for code payloads, or the list of answers for quiz payloads; link "Go to the
exercise" → `/lessons/{lessonId}`.

**ReferenceListPage** (`/reference`): `PageHeader` "Reference library" + list of pages (title link
+ summary). **ReferencePageView** (`/reference/:slug`): `PageHeader` = page title, `Markdown` body,
"Back to the reference library" link. Headings inside the Markdown get ids (slugified) so they can
be linked.

All pages: loading, error (with retry), and empty states.

## Steps

- [ ] Write `format.test.ts`, see it fail, implement `lib/format.ts`, see it pass.
- [ ] Implement the pages and routes above.
- [ ] Verify: `npx vitest run --project academy && npm run typecheck -w @academy/academy && npm run build && npx eslint apps/academy && npx prettier --write apps/academy` → clean.
- [ ] **Commit on your branch**: `git add -A && git commit -m "Add assessment, results, and reference pages"`.
