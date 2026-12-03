# Frontend audit — `resources/js` (2026-12-03)

Read-only audit. No application file was changed by it.

## 1. Summary

**The frontend is not yet optimal, and the quality gate is currently red.**

| Area                      | Result       | Note                                                         |
| ------------------------- | ------------ | ------------------------------------------------------------ |
| Quality gate (`composer`) | FAIL         | 1400 of 1401: one architecture rule broken by `PostForm.vue` |
| Types, lint, build        | PASS         | Build warns about one chunk over 500 kB                      |
| Async races and lifecycle | FAIL         | One leaked poll, one lost state, one focus loss              |
| Accessibility             | WARN         | No focus move on navigation; section titles are not headings |
| Bundle                    | WARN         | Acceptable; two heavy lazy or page-specific chunks           |
| Rendering performance     | NOT VERIFIED | No browser profiling; one jsdom measurement                  |
| Production observability  | FAIL         | Client errors never leave the browser                        |

## 2. Stack inventory

Vue 3.5, `@inertiajs/vue3` 3.11, Pinia Colada 2.0 with `autoRefetch`, TanStack Table 9.3,
Reka UI 2.12, Tailwind 4, Vite 8, TypeScript ~6.0. Versions as declared in `package.json`.

## 3. Findings

### HIGH

**H1. The gate fails on `PostForm.vue`.** CONFIRMED, confidence HIGH.
`Pages/Posts/components/PostForm.vue:453` and `:475`.
Evidence: `FrontendBoundariesTest > every interactive state carries a transition`.
Cause: the port dropped the `motion-reduce:transition-none` the React classes had.
Fix: add `transition-shadow duration-150 motion-reduce:transition-none` to both.
Verify: `composer gate`.

**H2. A backup poll can outlive its page.** CONFIRMED by reading, not reproduced. Confidence HIGH.
`Modules/Backups/composables/useRunBackup.ts:185` registers `onScopeDispose(clearPolling)`;
`run()` calls `startPolling()` at `:203` after an `await`.
Mechanism: leave the page while "Run backup" is in flight, and disposal runs first; the later
`startPolling()` creates timers that nothing clears.
Impact: requests every 5 s for up to 30 minutes, and a table reload on whatever page is open.
Fix: a `disposed` flag checked after the `await`. Verify: unmount during `run()`, advance timers,
expect one request.

**H3. A generation can lose its idea.** CONFIRMED by reading, not reproduced. Confidence HIGH.
`Pages/SocialMedia/components/GeneratePanel.vue:89` emits `started` after an `await`;
`Pages/SocialMedia/Create.vue:200` keys the panel by idea.
Mechanism: pick another idea while the request is pending; the old panel unmounts and Vue drops its
emit. Introduced by the port: the React callback lived on the page.
Impact: the running package is not tied to its idea, or is tied to a previous one.
Fix: record the active idea in the page, around `studio.start`.

**H4. The social list takes focus away while it refreshes itself.** POTENTIAL RISK, confidence HIGH.
`Modules/SocialMedia/composables/useSocialMediaList.ts:79` uses `useVisitPending()`, which counts
every visit (`lib/visits.ts`), including the 15 s background reload.
`Pages/SocialMedia/Index.vue:302-336` disables the search and filter controls on that flag.
Impact: while a package is generating, a focused field is disabled and loses focus every 15 s.
The React version used the same global flag.
Fix: a `pending` flag owned by this composable's own visits. Verify in a browser.

**H5. Navigation is silent for keyboard and screen-reader users.** CONFIRMED, confidence HIGH.
`Layouts/AppLayout.vue:124` has `<main tabindex="-1">`, but nothing moves focus or announces the new
page after an Inertia visit (no `router.on` in the layout or `app.ts` does so).
Impact: focus stays on the clicked link or falls to `body` (WCAG 2.4.3).
Fix: on a visit that changes the path, focus `main` unless the page already placed focus inside it.

### MEDIUM

**M1. Section titles are not headings.** CONFIRMED. `Components/ui/card/CardTitle.vue:10` renders a
`div`; there are 41 `<CardTitle>` uses. Screen-reader users cannot jump between sections.
Fix: an `as` prop defaulting to `h2`, with `h3` under an existing `h2`.

**M2. Invalid description list on the user profile.** CONFIRMED (axe: `definition-list`, `dlitem`).
`Pages/Users/Show.vue:284`: each group wraps an icon and a nested `div`, so `dt`/`dd` are not direct
children of the group. Fix: move the icon inside `dt`.

**M3. Some status messages may not be announced.** POTENTIAL RISK. A `role="status"` element is
inserted together with its text: `Pages/CompanyData/components/AssetCard.vue:185`,
`CompanyBrandingPanel.vue:110`, `Pages/Availability/Index.vue:360`.
Fix: keep the live region mounted and change its content.

**M4. Availability reloads skip the shared queue.** POTENTIAL RISK.
`Pages/Availability/Index.vue:183-189` calls `router.reload` directly; `lib/visits.ts` exists so a
reload waits for a table visit in flight. Fix: `reloadCurrentPage`.

**M5. Client errors cannot be diagnosed in production.** CONFIRMED. `app.ts` and
`Components/ErrorBoundary.vue` only write to `console`, and `vite.config.js` ships no source maps.
An intermittent failure leaves no trace on the server.
Fix: needs a decision (an error-reporting service, or a small rate-limited endpoint). Record error
class, route and build version; never messages or payloads.

### LOW

- `RichTextEditor` (123 kB gzip) loads with Posts Create and Edit; it could load after the form.
- `BrandMarkScene` (200 kB gzip, 777 kB raw) is the chunk behind the build warning. It is already
  loaded on demand on the public page.
- No `vite:preloadError` handler. Inertia's asset version covers navigation after a deploy, not a
  lazy import on a page already open.
- `Pages/Campaigns/Studio.vue`: the status watcher can send one extra reload after an action, because
  the cached status is older than the new props. POTENTIAL RISK.
- No retry for failed queries (open decision in `docs/VUE-MIGRATION.md`).

### Measurements

- Entry (static imports of `app.ts`): 435 kB raw, 148 kB gzip.
- A list page needs about 170 kB gzip more on first visit, mostly shared and cached afterwards; its
  own chunk is about 5 kB. Posts Create/Edit need about 270 kB.
- `PermissionMatrix` with 514 permissions, **in jsdom, not a browser**: mount 1122 ms, one toggle
  8–35 ms, 1960 DOM nodes. Measure in a browser before changing it.

### Checked and found sound

`AvatarCropperField` guards its lazy import with a session counter and handles failure. Object URLs,
observers, animation frames and window listeners found by search have a matching cleanup.

## 4. Vue migration assessment

Every page exists in Vue and no `.tsx` remains. Blockers to merging: H1, then the browser and CSP
checks listed in `docs/VUE-MIGRATION.md`. Rollback is the branch: nothing is committed or merged.

## 5. Action plan

1. Gate: H1.
2. Reliability: H2, H3, H4, M4.
3. Accessibility: H5, M1, M2, M3.
4. Needs your decision: M5, query retry.
5. Optional: the LOW items.

## 6. Verification log

- Graph: `index_status` (ready; several `.vue` files only partially parsed), so files were read and
  searched directly.
- Commands: `npm run types:check`, `npm run lint`, `npm run build`, `composer gate`,
  `npm run test:unit` (485 of 485 before the audit).
- Accessibility: `axe-core` over the DOM left by each test, with temporary files that were removed.
  It covers only those final states. Two `landmark-unique` hits and one `aria-input-field-name` hit
  come from test setup (several mounts, a label id that does not exist) and are not listed.
- **Not verified:** anything in a real browser, render profiling, colour contrast as painted, screen
  readers, mobile devices, the production CSP, production logs.

## 7. Corrections applied (2026-12-03)

Sections 1–6 describe the code **before** these changes.

| Finding | Status | What changed                                                                                |
| ------- | ------ | ------------------------------------------------------------------------------------------- |
| H1      | Fixed  | Transitions restored in `PostForm.vue`                                                      |
| H2      | Fixed  | `useRunBackup` does not start polling once disposed. Reproduced first: 13 requests, now 1   |
| H3      | Fixed  | The page binds a generation to its idea. Reproduced first                                   |
| New     | Fixed  | Picking another idea cleared the running state and allowed a second generation              |
| H4      | Fixed  | The social list tracks only its own visits; an older refresh is cancelled. Reproduced first |
| H5      | Fixed  | `lib/route-focus.ts` moves focus to the page heading when the path changes                  |
| M1      | Fixed  | `CardTitle` is an `h2`, or `h3` under another one                                           |
| M2      | Fixed  | Valid description list on the user profile                                                  |
| M3      | Fixed  | Live regions stay mounted                                                                   |
| M4      | Fixed  | Availability uses `reloadCurrentPage`                                                       |
| M5      | Fixed  | `POST /client-errors` and `Modules/Diagnostics`                                             |
| LOW     | Fixed  | Post editor loads lazily: Create and Edit block on 150 kB gzip instead of 273               |
| LOW     | Fixed  | `vite:preloadError` is reported. No automatic reload: it would discard typed work           |

`useVisitPending` lost its last consumer and was removed with its one test.

### Re-render measurement (jsdom, component updates per interaction)

| Interaction                           | Updates | Note                                                  |
| ------------------------------------- | ------- | ----------------------------------------------------- |
| Table, one keystroke in the search    | 2       | Nothing to do                                         |
| Table, selecting a further row        | 8       | Only the touched checkbox and the table               |
| Permission matrix, one of 514 toggled | 125     | One checkbox; 58 group buttons re-render. Not changed |

### Reading a client error

The log entry `client.error` holds the kind, error class, route pattern, Vue hook and
`chunk-HASH.js:line:column`. Production ships no source maps: rebuild the same commit locally with
source maps on to map the position. Only signed-in users report; public pages do not.

### Left open

- The Campaign studio's possible extra reload: changing that watcher risks a stale screen.
- Focus is not moved when the layout itself changes (sign-in to dashboard).
- Search and filter controls still disable during the user's own visit.
- `BrandMarkScene` still triggers the build's size warning; it is loaded on demand.
- Everything in "Not verified" above is still not verified.

## 8. Query retry and failure reports (2026-12-03)

- `@pinia/colada-plugin-retry`: a query is asked again twice, after 1 s and 2 s, only for a dropped
  network, a timeout or a 5xx. Mutations are never repeated.
- A query that stays failed is logged as `client.error` with `kind: query` and a label such as
  `query social-media/generation status 503`. 401, 403 and 419 are not logged. Only the first two
  key segments are used: later ones carry ids and what the user typed.
- Fixed on the way: a redirect to sign-in arrived with status 0, so a backup started with an
  expired session reported a timeout. It is a 401 now.
- Still not covered: failed writes that the screen handles, public pages, and alerting.
