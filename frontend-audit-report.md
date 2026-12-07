# Frontend audit — AquaShield

Date: 2026-12-05 · Branch `main` @ `f489617` · Scope: `resources/js/`, plus the Laravel, Inertia and
deployment points that affect it. Sections 1–6 describe the code **before** the fixes; the audit run
itself changed nothing but this file. Section 0 records the fixes applied afterwards.

## 0. Fix status (2026-12-05)

Nothing was committed. Nothing was checked in a browser.

| Finding | State                           | What changed                                                              |
| ------- | ------------------------------- | ------------------------------------------------------------------------- |
| H1      | Fixed                           | Tabs share the activity clock (`useIdleSession.ts`); unit tests           |
| M1      | Fixed                           | A failed sign out re-arms the timer; unit test                            |
| M2      | Fixed                           | Job polls are in `EnforceIdleSession::UNATTENDED_ROUTES`; feature test    |
| M3      | Fixed, Back not verified        | `Inertia::clearHistory()` in both middleware; `lib/session-teardown.ts`   |
| M4      | Fixed                           | `shouldStopPolling`; Studio notice and retry; tests                       |
| M5      | Fixed, Linux CI not seen        | `js/Pages`                                                                |
| M6      | Fixed                           | Hidden maps moved to git-ignored `sourcemaps/`                            |
| M7      | Fixed                           | "Part of the app did not load" notice with reload                         |
| M8      | Fixed, browser not verified     | `aria-disabled` on paging, sorting and page size; test                    |
| M9      | Fixed                           | One live region announces the row summary; test                           |
| M10     | Fixed, browser not verified     | Pause control (`MotionToggle.vue`) on every layout                        |
| M11     | **Partly**                      | `PHP_CLI_SERVER_WORKERS=4`; compression and cache headers still unchecked |
| M12     | Fixed                           | `.opencode/`, `AGENTS.md`, mirrors, READMEs, records                      |
| L1      | Fixed                           | `userMessage()`; a failed bulk write now re-reads the rows                |
| L2      | Fixed                           | Failure handlers on the Kanban, lead and dialog writes                    |
| L3      | Fixed for typing                | Search keystroke: 350 → 0 cell calls at 50 rows. Row toggle unchanged     |
| L4      | Applied, waterfall not measured | The page chunk is declared to `@vite`                                     |
| L5      | Fixed                           | Address results announced; editor `role="group"`                          |
| L6      | **Open**                        | Needs a browser; TresJS docs do not say whether unmount disposes          |
| L7      | Fixed                           | All `.ts` type-checked; fixtures in 6 test files corrected                |
| L8      | Fixed                           | Job polls pause in hidden tabs                                            |

### Bundle, before and after (JS, gzip, production build)

| Page                 | Before    | After     | Chunks   |
| -------------------- | --------- | --------- | -------- |
| Entry                | 113.2 KiB | 111.5 KiB | 3 → 4    |
| `Welcome`            | 172.5 KiB | 122.9 KiB | 10 → 6   |
| `Auth/Login`         | 185.8 KiB | 180.5 KiB | 52 → 43  |
| `Dashboard`          | 265.7 KiB | 254.7 KiB | 86 → 67  |
| `Users/Index`        | 286.3 KiB | 272.5 KiB | 97 → 68  |
| `Availability/Index` | 298.1 KiB | 284.7 KiB | 109 → 84 |
| `Settings/Profile`   | 319.7 KiB | 306.1 KiB | 108 → 82 |

CSS went from 25.5 to 25.8 KiB. Measured and rejected: grouping UI libraries into one chunk (entry
grew to 164 KiB), a lazy command palette (1.3 KiB), and Zod namespace imports (no change).

## 1. Summary

**The code is Vue, not React.** `resources/js/` holds 273 `.vue` files and no `.tsx`. `AGENTS.md`,
`rules.md` and three skills still say React (finding M12).

The frontend is in good shape on the basics: type check, lint and 559 tests pass, queries pass an
`AbortSignal` and declare cache lifetimes, timers and observers are cleaned up, and `npm audit
--omit=dev` reports 0 vulnerabilities. The defects found are mostly in behaviour that unit tests do
not exercise: several tabs, failed requests, server-initiated sign-out, and Linux CI.

**No browser check was done**, and `docs/VUE-MIGRATION.md:344-347` still says the Vue screens were
never checked in a real browser or under the production CSP. They are on `main`. Confirm whether
those checks happened.

No CRITICAL finding. 1 HIGH, 12 MEDIUM, 8 LOW.

| Area                        | Result        | Notes                                                |
| --------------------------- | ------------- | ---------------------------------------------------- |
| Types and contracts         | PASS          | `vue-tsc` clean; some test files not covered (L7)    |
| State ownership             | PASS          | URL, Inertia props and Colada kept apart; no stores  |
| Reactivity and rendering    | PASS          | One measured over-render, low cost (L3)              |
| Memory and lifecycle        | PASS (static) | No heap snapshots taken; WebGL not verified (L6)     |
| Async and races             | WARN          | M1, M4                                               |
| Session and multi-tab       | **FAIL**      | H1, M1, M2, M3                                       |
| Tables                      | WARN          | M8, M9                                               |
| Forms                       | PASS          | L1, L2 are polish                                    |
| Accessibility (WCAG 2.2 AA) | WARN          | M8, M9, M10, L5; no screen reader or browser testing |
| Security (client side)      | WARN          | M3; one sanctioned `v-html`; no tokens in storage    |
| Performance and bundle      | WARN          | Sizes measured; runtime speed NOT VERIFIED           |
| Production debugging        | WARN          | M6, M7                                               |
| Testing and CI              | WARN          | M5; no E2E                                           |
| CSP, visual, real devices   | NOT VERIFIED  | No browser automation installed                      |

## 2. Stack inventory

| Package                             | Installed             | Registry latest (2026-12-05) |
| ----------------------------------- | --------------------- | ---------------------------- |
| Node / npm                          | 26.12.1 / 11.20.0     | —                            |
| `vue`                               | 3.5.46                | 3.5.47 (patch)               |
| `@pinia/colada`                     | 2.0.0                 | 2.0.0                        |
| `@pinia/colada-plugin-auto-refetch` | 0.2.7                 | 0.2.7                        |
| `@pinia/colada-plugin-retry`        | 1.0.3                 | 1.0.3                        |
| `pinia`                             | 4.1.0                 | 4.1.0                        |
| `@inertiajs/vue3`                   | 3.11.0                | 3.11.0                       |
| `reka-ui`                           | 2.12.0                | 2.12.0                       |
| `@tanstack/vue-table`               | 9.3.1                 | 9.3.1                        |
| `@vueuse/core`                      | 15.1.0                | 15.1.0                       |
| `vite`                              | 8.3.8                 | 8.4.1 (minor)                |
| `typescript` / `vue-tsc`            | 6.0.3 / 3.3.14        | — / 3.3.14                   |
| `zod`, `motion-v`, `@tresjs/core`   | 4.6.7, 2.13.0, 5.12.0 | same                         |

No upgrade is recommended on newness alone. PHP and Laravel versions were not checked in this run.

### Bundle measurements

`vite build` with `NODE_ENV=production` into a temporary folder; gzip sizes computed from the
manifest closure. These are transfer sizes, not timings.

| What                          | JS gzip   | Note                          |
| ----------------------------- | --------- | ----------------------------- |
| Entry (every page)            | 113.2 KiB | 3 chunks; plus 25.5 KiB CSS   |
| `Auth/Login`                  | 185.8 KiB | 52 chunks                     |
| `Dashboard`                   | 265.7 KiB | 86 chunks, before calendar    |
| `Users/Index` (typical list)  | 286.3 KiB | 97 chunks                     |
| `Settings/Profile` (heaviest) | 319.7 KiB | 108 chunks                    |
| `Welcome` (public)            | 172.5 KiB | plus 197 KiB lazy 3D scene    |
| Lazy: `RichTextEditor`        | 127.1 KiB | Tiptap and ProseMirror        |
| Lazy: `BoardCalendar`         | 81.6 KiB  | FullCalendar 81% of the chunk |
| `PhoneField`                  | 41.2 KiB  | `libphonenumber-js` 96%       |
| `zod` chunk                   | 24.3 KiB  | 100% `zod`                    |

Fonts and images are not included.

**Local environment note.** The audit shell had `NODE_ENV=development`. Vite kept it, and the build
shipped development code (`@vue/devtools-kit`; entry chunk 102.4 KiB instead of 79.5 KiB). The
Dockerfile declares no `NODE_ENV` argument, so this should not reach production. If your own terminal
sets it, local `npm run build` output is not representative.

## 3. Findings

### HIGH

#### H1. An idle tab signs out a user who is working in another tab

- **Where:** `resources/js/Modules/Auth/composables/useIdleSession.ts:43-44, 118-157`; mounted per tab
  by `Layouts/AppLayout.vue` and `Layouts/AuthLayout.vue`.
- **Evidence:** `lastActivity` is a local variable fed only by this window's events. A search for
  `BroadcastChannel`, `useStorage` and `storage` listeners finds only `lib/theme.ts:121`.
- **Mechanism:** the user works in tab A. Tab B receives no events, shows the warning after 5
  minutes, and 60 s later calls `logout()`, which posts `/logout` for the shared session.
- **Impact:** forced sign-out while working; unsaved form input is lost.
- **Smallest fix:** share the last-activity timestamp between tabs (`localStorage` plus the `storage`
  event, or `BroadcastChannel`), throttled; `tick()` uses the newest value and closes a warning when
  another tab is active. Keep the rule that activity during the warning is not consent in that tab.
- **Verify:** unit test where a shared timestamp advances without local events. Manually: two tabs,
  work in one for 7 minutes.
- **Confidence:** HIGH · **Status:** CONFIRMED (code path; not run in a browser).

### MEDIUM

#### M1. A failed `/logout` disables the idle timer for the rest of the tab

- **Where:** `useIdleSession.ts:86-91, 119-121`; `lib/auth.ts:16-39` (no failure handling).
- **Evidence:** reproduced with the real composable under fake timers and a `/logout` that never
  completes: `after grace: visible=true logoutPosts=1` → `Sign out` again: still `1` → `Keep
working`: dialog closes → one more idle hour: `visible=false logoutPosts=1`.
- **Mechanism:** `logoutStarted` is set before the request and never reset.
- **Impact:** after a network drop at expiry, "Sign out" does nothing and the tab never warns again.
  The server still expires the session on the next counted request, except when M2 keeps it alive.
- **Smallest fix:** reset the latch when the logout visit fails (`onNetworkError`, `onHttpException`),
  and show the failure in the dialog.
- **Verify:** turn the scenario above into a test that expects a second POST.
- **Confidence:** HIGH · **Status:** CONFIRMED (reproduced).

#### M2. Background status polls count as user activity

- **Where:** `app/Http/Middleware/EnforceIdleSession.php:65-67` excludes only `client-errors.store`,
  `contact-supports.unread` and `leads.new-summary`.
- **Evidence:** the Campaign Studio polls `/campaigns/ai/{uuid}/status` every 15 s even when nothing
  is running, and every 5 s when something is (`useCampaignStatus.ts:28-46`). SocialMedia, Post and
  Backups status polls are not excluded either.
- **Impact:** the server-side idle control, described there as the trust boundary, never expires a
  session while such a tab polls. Only the client dialog does, and M1 can disable it.
- **Smallest fix:** add the status routes to the exclusion list (take exact names from `php artisan
route:list`).
- **Verify:** a case in `tests/Feature/Auth/IdleSessionTest.php`: hitting a status route does not
  move `auth.last_activity_at`.
- **Confidence:** HIGH · **Status:** CONFIRMED (static).

#### M3. Server-initiated sign-outs skip the client teardown

- **Where:** `EnforceIdleSession.php:40-48`, `EnsureAccountIsActive.php:49-61`,
  `useIdleSession.ts:62-67`. The only teardown is `lib/auth.ts:16-38`.
- **Evidence:** `clearHistory` appears in no PHP file. History encryption is on in production
  (`config/inertia.php`, `history.encrypt`).
- **Mechanism:** on these paths the history key and `social-media:*` session storage survive. On paths
  where Inertia renders `/login` without a full reload (for example a password change elsewhere), the
  Colada cache survives too.
- **Impact:** on a shared computer, Back may show the previous user's page data (leads, staff).
- **Smallest fix:** call `Inertia::clearHistory()` after invalidating the session in both middleware;
  run the storage and cache cleanup when a guest layout mounts.
- **Verify:** in production-like HTTPS, let a session expire, then press Back. Feature test: the login
  page response carries `clearHistory`.
- **Confidence:** HIGH for the missing teardown, LOW for what Back actually shows · **Status:**
  POTENTIAL RISK.

#### M4. The Studio status poll stops silently after one failed round

- **Where:** `useCampaignStatus.ts:35-46, 82-86, 90-94`; consumer `Pages/Campaigns/Studio.vue:94-105`.
- **Evidence:** any error returns `false` from `autoRefetch`, and the composable exposes no error.
- **Mechanism:** a server restart or proxy fault longer than the two retries (1 s, 2 s).
- **Impact:** the screen stays on "generating" with no message until the tab is refocused, the browser
  reports a reconnect, or the page is reloaded. This looks like an intermittent production fault.
- **Smallest fix:** stop only on non-transient errors, as `useHeaderFeed.ts:60-63` already does with
  `isTransientFailure`; expose the error and show a retry in the Studio.
- **Verify:** extend `useCampaignStatus.test.ts` with a 502 followed by a 200.
- **Confidence:** HIGH · **Status:** CONFIRMED (static).

#### M5. Linux CI looks for `js/pages`; the folder is `js/Pages`

- **Where:** `config/inertia.php:78-81` and `:113`; `.github/workflows/ci.yml:76-142`.
- **Evidence:** git tracks `resources/js/Pages`. `testing.ensure_pages_exist` is `true`. The
  `ubuntu-latest` job runs Blog and ContactSupport tests that call `->component(...)`.
- **Impact:** those assertions should fail on a case-sensitive filesystem. Windows hides it.
- **Smallest fix:** `resource_path('js/Pages')`.
- **Verify:** check the last `postgres-blog-post` run.
- **Confidence:** HIGH for the mismatch, MEDIUM for the failure · **Status:** CONFIRMED mismatch; CI
  result NOT VERIFIED.

#### M6. Production client errors cannot be mapped back to source

- **Where:** `vite.config.js:56` (`sourcemap: false`); `Modules/Diagnostics/composables/clientErrors.ts:48-62`.
- **Evidence:** reports send only `chunk.js:line:column`, and no map is produced anywhere.
- **Impact:** an intermittent production fault points at a minified position with no way back.
- **Smallest fix:** `sourcemap: 'hidden'`, then move the `.map` files out of `public/` in the Docker
  build and keep them privately per release. Never serve them.
- **Verify:** no `.map` under `public/build` in the image; resolve one real report.
- **Confidence:** HIGH · **Status:** CONFIRMED.

#### M7. A page chunk that fails to load gives the user no message

- **Where:** `resources/js/app.ts:41-50`; `clientErrors.ts:88-94`.
- **Evidence:** `resolve` has no failure path. `ChunkLoadError.vue` covers only five async components.
  `ConnectionBanner` listens for Inertia network errors, not chunk errors.
- **Impact:** on a flaky network a click may appear to do nothing. Asset versioning should cover the
  post-deploy case with a full reload.
- **Smallest fix:** on `vite:preloadError`, show a persistent "reload" notice (no automatic reload).
- **Verify:** block a page chunk in DevTools and navigate to it.
- **Confidence:** MEDIUM · **Status:** POTENTIAL RISK.

#### M8. Keyboard focus is likely lost after paging or sorting a table

- **Where:** `Components/DataTable/DataTableKit.vue:254, 521, 765, 792, 808`.
- **Evidence:** the sort, page and page-size controls are disabled while their own visit loads. The
  component already avoids this for the search input (line 340). `useRouteFocus` ignores query-only
  changes.
- **Impact:** browsers can move focus to `<body>` when the focused control is disabled (WCAG 2.4.3).
- **Smallest fix:** use `aria-disabled` and ignore the click while loading, for those controls.
- **Verify:** keyboard only, in Chrome and Firefox: press "Next page" and check
  `document.activeElement`.
- **Confidence:** MEDIUM · **Status:** POTENTIAL RISK (jsdom cannot show it).

#### M9. "No results" is not announced

- **Where:** `DataTableKit.vue:315-317, 631-653, 731-735`.
- **Evidence:** the status region only says "Loading" or "Updating"; the empty row has no live role;
  the footer with `aria-live` is removed when `total` is 0.
- **Impact:** a screen reader user who filters to nothing hears nothing (WCAG 4.1.3).
- **Smallest fix:** write the result summary, including zero, into the existing persistent region.
- **Verify:** component test on the region text; one screen reader pass.
- **Confidence:** HIGH · **Status:** CONFIRMED (template).

#### M10. Looping motion has no pause control

- **Where:** `Components/WelcomeHero.vue:64-97`, `WelcomeWhy.vue:37`, `WelcomeBrandMoment.vue:153-162`,
  `BrandMarkParticles.vue` (12 s cycle), `Layouts/AuthLayout.vue:40`.
- **Evidence:** infinite CSS and WebGL loops. `globals.css:976-986` and `showScene` honour
  `prefers-reduced-motion`, but there is no on-page control.
- **Impact:** WCAG 2.2.2 (level A) applies to automatic motion longer than 5 s beside content.
- **Smallest fix:** one pause toggle for the public page, or stop the loops within 5 s.
- **Verify:** manual check with reduced motion off.
- **Confidence:** MEDIUM · **Status:** CONFIRMED loops; conformance judgement.

#### M11. Production asset delivery is unverified and probably unoptimised

- **Where:** `docker/supervisord.conf:9` (`php artisan serve`); already in the open backlog of
  `docs/agent/security-status.md`.
- **Evidence:** heavy pages need 80–110 JS chunks (table in §2). PHP's development server is not
  designed to compress or to set long-lived cache headers.
- **Impact:** if the platform edge adds neither, every visit transfers uncompressed bytes through the
  same process that serves the app.
- **Smallest fix:** measure first. If headers are missing, serve `public/` from a production web
  server.
- **Verify:** `curl -sI -H "Accept-Encoding: br, gzip" https://<host>/build/assets/<file>.js` and
  check `content-encoding` and `cache-control`.
- **Confidence:** MEDIUM · **Status:** NOT VERIFIED.

#### M12. Project guidance still describes React

- **Where:** `AGENTS.md` ("The code on disk is still React 19"), `.opencode/rules/rules.md:104-109`,
  `frontend/SKILL.md:12-16`, `owasp/STACK.md:12-13`, `frontend/SKILL-ARCHITECTURE.md` §4,
  `docs/agent/gate.md` (`tsc --noEmit`).
- **Impact:** agents and new developers are told to write React and that Vue boundaries are
  review-only, although `FrontendBoundariesTest.php` already scans `.vue`.
- **Smallest fix:** update `.opencode/` and `AGENTS.md`, then `npm run syn`. Also record the result of
  the browser checks in `docs/VUE-MIGRATION.md`.
- **Confidence:** HIGH · **Status:** CONFIRMED.

### LOW

| #   | Where                                                                                                                                              | Finding and smallest fix                                                                                                                                                                                                                                | Status · confidence         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| L1  | `lib/crud-table.ts:350-355`, `Users/composables/useUserBulkActions.ts:150-155`, `lib/forms.ts:392-395`, `Forms/AddressAutocompleteField.vue:85-95` | `cause.message` can show "Failed to fetch" or a Google error to users. Show app copy for anything that is not `HttpRequestError`; reload the table after a failed bulk write, since its outcome is unknown.                                             | CONFIRMED · HIGH            |
| L2  | `LeadKanban.vue:150-170`, `Pages/Leads/Show.vue:85-165`, `PermissionDialog.vue`, `IdeaEditDialog.vue`, `ManualIdeaSheet.vue`                       | Writes handle only `onError`; 403, 419 and 500 fall to Inertia's modal, which `lib/inertia-errors.ts` says can leave a dialog stuck. Spread `writeFailureHandlers`.                                                                                     | POTENTIAL RISK · MEDIUM     |
| L3  | `DataTableKit.vue`                                                                                                                                 | Every search keystroke, row toggle and dialog open re-runs all cell slots: 105 calls at 15 rows and 350 at 50 (7 columns). jsdom cost was 2–30 ms. Do nothing unless real-browser INP shows it; then isolate the search box or extract a row component. | CONFIRMED (measured) · HIGH |
| L4  | `resources/views/app.blade.php:67`                                                                                                                 | Only the entry is declared to `@vite`, so the page chunk graph is requested after the app runs. Add `resources/js/Pages/{$page['component']}.vue` to `@vite`; check the Laravel Vite docs and compare a waterfall before and after.                     | POTENTIAL RISK · MEDIUM     |
| L5  | `AddressAutocompleteField.vue:330-342`, `RichTextEditor.vue:269`                                                                                   | Address results are not announced when they arrive (LeadPicker does). `role="toolbar"` has no arrow-key model: add it or use `role="group"`.                                                                                                            | CONFIRMED · MEDIUM          |
| L6  | `WelcomeBrandMoment.vue:46-63`, `BrandMarkScene.vue:28-38`                                                                                         | The canvas is remounted on each scroll out and in. Confirm in a browser that WebGL contexts are released ("Too many active WebGL contexts").                                                                                                            | NOT VERIFIED · LOW          |
| L7  | `tsconfig.json:20-28`                                                                                                                              | Tests under `Pages/` and `Components/`, and module tests outside `composables/`, are not type-checked. Widen `include`.                                                                                                                                 | CONFIRMED · MEDIUM          |
| L8  | `useRunBackup.ts:166-184`, `useSocialMediaStudio.ts:117-121`, `usePostAiStudio.ts:108-111`                                                         | These polls continue in hidden tabs, unlike the header feeds and Studio. Pause on hidden visibility.                                                                                                                                                    | CONFIRMED · HIGH            |

### Checked and found sound

- `requestJson`: timeout combined with caller abort; 5xx messages never surfaced.
- Table visits and background reloads are ordered (`lib/visits.ts`, `lib/crud-table.ts`).
- Availability and lead searches key the query by input, so stale answers cannot overwrite.
- Address autocomplete drops stale responses with sequence counters.
- Cleanup present: `useFilePreviews`, cropper, signature pad, particle buffers, export aborts.
- Query retries apply to transient failures only; mutations are not retried.
- One `v-html` sink (`PostContent.vue`), pinned by an architecture test. Server sanitiser not
  re-audited here.

### Advanced Vue 3.5 patterns: what applies here

| Pattern                                                  | State                                                                                 | Advice                                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `shallowRef` with whole replacement                      | In wide use                                                                           | Keep.                                                                                                                  |
| `onWatcherCleanup`, registered before `await`            | Used for timers and listeners                                                         | Keep.                                                                                                                  |
| `defineAsyncComponent` for heavy widgets                 | Calendar, editor, dialogs, 3D                                                         | Keep; always pass `errorComponent`.                                                                                    |
| Colada `defineQueryOptions`, `signal`, `placeholderData` | Used consistently                                                                     | Keep.                                                                                                                  |
| Polling as a function of data and error                  | Inconsistent                                                                          | Standardise on "stop only for non-transient errors" (M4, L8). A third copy justifies a helper.                         |
| `motion-v` only for layout, gesture or scroll work       | Static import on `Welcome`: `motion-dom` and `motion-v` are 87% of its 56.7 KiB chunk | Project rule (`SKILL.md` §13) asks for CSS first and lazy loading. Replace simple entrances with CSS, then re-measure. |
| `v-memo`, virtualisation, `KeepAlive`                    | Not used                                                                              | Do not add: no measured need (≤100 rows, server paginated).                                                            |
| Optimistic updates (`router.optimistic`)                 | Not used for Kanban moves                                                             | Optional UX change; needs rollback tests.                                                                              |
| Field performance data (`web-vitals`)                    | None                                                                                  | Without it, LCP, INP and CLS claims cannot be made.                                                                    |

## 4. Vue migration assessment

The port is complete in code. What remains is verification and clean-up.

**Blockers before calling it done**

1. Browser and production-CSP checks listed in `docs/VUE-MIGRATION.md:358-442` (not evidenced).
2. M5 (Linux CI) and M12 (guidance).

**Phases**

1. Verify: run the listed screen checks over HTTPS with the production CSP and both themes.
2. Lock in: fix M5; confirm `FrontendBoundariesTest` passes on Windows and Linux.
3. Clean up: remove `.tsx` globs in tests, lint and `vitest.config.ts`; update the two READMEs the
   migration document lists; retire `SKILL-REACT-LEGACY.md`.
4. Optional: evaluate `eslint-plugin-vue`, because oxlint does not lint templates.

**Rollback:** revert the migration commits as one range and redeploy the previous image. No database
change is tied to the frontend port (not verified commit by commit).

**Acceptance criteria:** both CI jobs green; no CSP violation on any screen; keyboard pass on tables,
dialogs, comboboxes and Kanban; `docs/VUE-MIGRATION.md` records who checked what and when.

## 5. Action plan

**Quick wins (hours)**

- M5 path casing · M2 route exclusions · M9 result announcement · M4 poll stop condition · L1 copy.

**Security and reliability**

- H1 shared activity clock → M1 logout latch → M3 teardown on server sign-out. Do these together:
  they share one code area and one test file.
- M6 hidden source maps · M7 chunk failure notice · L2 write handlers.

**Structure and guidance**

- M12 documentation · L7 type-check coverage · §4 clean-up.

**Measure, then decide**

- M11 headers · L4 preload · `motion-v` on `Welcome` · M8 and L6 in a real browser · field Web Vitals.

## 6. Verification log

**Graph tools called:** `list_projects`, `index_status`, `get_architecture`, `search_graph`,
`trace_path` (`requestJson`: 32 direct callers), `search_code` (`clearHistory`),
`check_index_coverage`. `get_code_snippet` was not used; source was read directly, mostly because the
graph resolves `.vue` poorly. Coverage reported `no_recorded_issue` with `freshness:
metadata_changed` for the paths checked, so claims rest on direct reads.

**Commands**

| Command                                     | Result                                             |
| ------------------------------------------- | -------------------------------------------------- |
| `npm run types:check`                       | exit 0                                             |
| `npm run lint`                              | exit 0                                             |
| `npm run test:unit`                         | 95 files, 559 tests passed (jsdom canvas warnings) |
| `npm audit --omit=dev`                      | 0 vulnerabilities                                  |
| `vite build --outDir <temp>`                | succeeded; `public/build` not touched              |
| Temporary Vitest harness (outside the repo) | table render counts (L3); logout latch (M1)        |

**Documentation consulted (Context7):** Pinia Colada (query defaults, cancellation, invalidation,
auto-refetch, retry), Vue (watcher cleanup, `shallowRef`; it served current docs, not a 3.5 snapshot),
Inertia v3 (history encryption), TresJS (canvas disposal). One web search about Pinia devtools in
production was superseded by direct measurement:
[Pinia 4 upgrade PR](https://github.com/kenjiwilkins/phonograph/pull/171),
[Wikimedia ticket](https://phabricator.wikimedia.org/T442624).

**Files read:** the frontend, OWASP and principles skills, the agent documents, the build
configuration, the app entry, layouts, shared `lib/`, the composables and components named above,
the session middleware and the deployment files. This was targeted: not every one of the 273 `.vue`
files was read, and passkey, two-factor and e-mail code flows were not reviewed in depth.

**Not verified**

- Anything needing a browser: CSP, focus, screen readers, visual contrast, drag and drop, WebGL,
  heap snapshots, runtime performance.
- Pest, including the frontend architecture tests: PHP is not on the Bash `PATH` used here.
- Production asset headers (M11) and CI run results (`gh` is not installed; the GitHub connector
  rejected its token).
- Reading `node_modules` was blocked by a project hook and some shell commands were denied by
  permissions; none of these was bypassed.
- `CLAUDE.md` asks to install Laravel Boost before application changes. Nothing was installed.

Would you like me to apply the corrections phase by phase?
