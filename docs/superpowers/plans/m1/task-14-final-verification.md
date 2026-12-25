# Task 14: Final verification, GitHub repository, push, CI green

**Goal:** Prove M1's acceptance criteria with executed evidence, publish the repository, and get the
GitHub Actions run green. Controller task (not delegated), using
superpowers:verification-before-completion.

## Steps

- [ ] **Fresh-clone check** (catches anything that only works because of local state):
  ```bash
  rm -rf /tmp/pa-clone && git clone /Users/mullaguri.thanuj/playwright-learn /tmp/pa-clone
  cd /tmp/pa-clone && npm ci && npm run verify
  ```
  Expected: lint, format, typecheck, unit/integration, content check, and e2e all pass.
  This shell cannot listen on 127.0.0.1 (`EPERM`, even with the sandbox disabled), so the launcher
  tests skip and e2e cannot run here. Evidence for those comes from the green GitHub Actions run
  (CI=true forces the launcher tests on) and from the user's own terminal run, using the exact
  commands handed over with absolute paths. The learner start check below is likewise the user's.
- [ ] **Learner start check:** in the clone, `ACADEMY_PORT=4460 npm start` in the background; open
  `http://127.0.0.1:4460` with the `run` skill / browser automation; complete one exercise; stop
  with Ctrl+C (SIGINT); start again; confirm the dashboard still shows the progress. Stop it.
- [ ] **Acceptance mapping:** for each of spec §15's 7 acceptance items, record the command and its
  result in `docs/IMPLEMENTATION_STATUS.md` (verified items only; anything not verified stays
  "Implemented (not yet verified)" or "Planned"). Update `docs/DEVELOPMENT_ROADMAP.md` (M1 → Done).
- [ ] **Public-repo hygiene:** `git ls-files | xargs grep -nIiE "apple\.com|password|secret|token" || true`
  and confirm nothing personal or secret is tracked (`data/`, `.env*`, generated Prisma client are
  ignored).
- [ ] **Publish:** `gh repo create mThanuj/playwright-academy --public --source /Users/mullaguri.thanuj/playwright-learn --remote origin --push`
  (confirmed by the user earlier: public repository). If `origin` exists already, `git push -u origin main`.
- [ ] **CI:** watch the run (`gh run watch` in the background / Monitor). If it fails, use
  superpowers:systematic-debugging, fix, commit, push, and repeat until green.
- [ ] **Report:** M1 summary for the user with "verified here" vs "pending your run" kept separate,
  then continue to the M2 plan (continuous mode, as chosen by the user).
