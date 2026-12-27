---
name: verify-milestone
description: Use at the end of a Playwright Academy milestone, or whenever someone claims the project is done or passing. Runs the full verification (npm run verify), checks that the documentation is truthful against the code, updates IMPLEMENTATION_STATUS.md and DEVELOPMENT_ROADMAP.md with real results, and reports verified and pending items separately.
---

# Verify a milestone

Nothing is "done" until a command was run and its output read. This skill turns that into a
procedure. Never mark an item verified from memory, from a plan, or from another person's report.

## Required reading

- `CLAUDE.md` (definition of done) and the milestone's acceptance list in the design
  (`docs/superpowers/specs/2026-12-25-playwright-academy-design.md`, section 15) and plan.
- `docs/IMPLEMENTATION_STATUS.md` and `docs/DEVELOPMENT_ROADMAP.md` (current claims).

## 1. Run the verification, one command at a time

Run each command separately and keep the last lines of the output. Run long ones in the background
and watch the log.

```
npm ci                   (clean install; also runs prisma generate)
npm run lint
npm run format:check
npm run typecheck
npm test
npm run content:check
npm run test:e2e         (builds first; needs a Playwright browser: npx playwright install chromium)
```

`npm run verify` runs all of these except `npm ci`, in order, and stops at the first failure.

If a command cannot run here, retry once with the sandbox restrictions removed. If it still
cannot run (for example local ports cannot bind), do not guess: give the user the exact command with
absolute paths, say what output to send back, and mark the item pending.

Also confirm in GitHub Actions that the same commit passed: `gh run list --branch <branch> --limit 5`
and `gh run view <id>`. A local pass does not replace the CI result, and a CI pass does not replace
a local run.

## 2. Check the documentation against the code

For each claim you are about to leave in the docs, find the code or the output that proves it:

- Commands in `README.md`, `CLAUDE.md`, and `docs/LEARNER_GUIDE.md` exist in `package.json` scripts.
- The API endpoint table in `docs/ARCHITECTURE.md` matches `apps/api/src/routes/`.
- Content ids and counts in `docs/CURRICULUM.md` match the `npm run content:check` summary line.
- Sandbox flags and limits in `CLAUDE.md` and `docs/SECURITY.md` match `buildNodeArgs` and
  `DEFAULT_LIMITS` in `packages/sandbox/src/index.ts`.
- Model and field names in `docs/DATA_MODEL.md` match `apps/api/prisma/schema.prisma`.
- Every relative link in the docs resolves to a file.
- Nothing planned is described as implemented. Remove or relabel anything unverified.

## 3. Update the status documents

- `docs/IMPLEMENTATION_STATUS.md`: for every feature set the status to `Verified` (with the evidence
  command and the date it was run), `Implemented (not yet verified)`, or `Planned`. Update known
  limitations and the "last updated" date. Failures and skipped checks are written down plainly.
- `docs/DEVELOPMENT_ROADMAP.md`: mark the milestone "Done" only when every acceptance item has a
  verified result and CI passed on the pushed commit. Otherwise keep "In progress" and say what is left.

## 4. Report

End with two separate lists:

```
Verified here (command, result, date):
- npm run lint: passed
- ...

Pending or failed (why, and the exact command for the user to run):
- npm run test:e2e: <not run: ports cannot bind here> -> run /absolute/path/... and send the tail
```

Quote the final lines of real output (test counts, "Content OK ..."). Do not write "should pass".

## Done checklist

- [ ] Every command in step 1 was run, or is listed as pending with the exact command to run.
- [ ] CI result for the pushed commit was checked, or is listed as pending.
- [ ] Docs checked against code (step 2); discrepancies fixed or listed as follow-ups.
- [ ] Status documents updated with real results only.
- [ ] Verified and pending items reported separately. No AI attribution anywhere.
