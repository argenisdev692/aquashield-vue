---
name: frontend-review-reference
description: Deep review checklists for the Vue frontend — reactivity, memory, async races, Inertia visits, TanStack Table, WCAG 2.2 AA, performance measurement, security, testing and observability. Load only the sections a task touches.
---

# Frontend review reference

These are things to **check**, not new rules: rules live in `frontend/SKILL.md`,
`SKILL-ARCHITECTURE.md` and `owasp/`. Apply only what the code in scope touches.

## 1. Reactivity and rendering

- Which sources does each computed or effect read? Look for broad store subscriptions, unnecessary
  `reactive()`, lost reactivity from destructuring, deep reactivity on large or third-party objects.
- Computed values that are expensive, impure or allocate on every access (`filter().map()`).
- Watchers that duplicate derivation, `deep: true` over large graphs, feedback loops, wrong `flush`.
- Inline object or array props (a new identity updates the child), missing or index `:key`.
- `v-if` vs `v-show` by lifecycle and frequency; `v-once` / `v-memo` only on measured hot paths.
- `provide` / `inject` typed with `InjectionKey`, failing loudly when missing.
- Composables: normalise inputs with `toValue`, return `readonly` state plus actions, create effects in
  synchronous setup scope, no hidden shared state, no `window` access during setup without a guard.
- Multi-root components declare `inheritAttrs: false` and bind deliberately.
- Diagnose with Vue DevTools update highlighting, `onRenderTracked` / `onRenderTriggered`
  (development only) and `app.config.performance`.
- Vue is not React: do not prescribe React-style memoisation.

## 2. Memory and lifecycle

- Listeners (same reference, or `AbortSignal`), timers, animation frames, `Mutation` / `Resize` /
  `IntersectionObserver`, `WebSocket`, `EventSource`, `BroadcastChannel`, workers, media tracks,
  object URLs, third-party widgets, teleported nodes.
- Watchers created after `await`, at module scope or in a detached `effectScope` are not disposed.
- `KeepAlive`: handle activate/deactivate, bound `max`.
- Bounded caches: query `gcTime`, store reset on logout.
- Inertia keeps page props in `history.state`: no large collections in shared props; check
  `encryptHistory` / `clearHistory` for sensitive data.
- Evidence: two heap snapshots after 10–20 repetitions; measure after 20–30 navigations. No leak claim
  without retention evidence.

## 3. Async and concurrency

- Stale responses overwriting newer ones, duplicate requests from watchers or mounts.
- `onWatcherCleanup(() => controller.abort())`, and the `signal` actually reaching `fetch`.
- Cancellation does not guarantee order: keep a request token where it matters.
- Double submit (guard the handler with `processing`; Enter bypasses a disabled button).
- Optimistic updates roll back on 409/422, not only on network errors.
- Retries never on non-idempotent writes. Debounce or throttle only with a reason.
- Inertia: `preserveState` / `preserveScroll` / `replace` / `only` used deliberately; a cancelled visit
  (`router.cancelAll`) must not clear a newer visit's state; callback order must not double-toast or
  double-navigate; reset `useForm` errors on a new attempt.
- Multi-tab edits need a conflict policy. Check logout and account switch with two users.
- Test with controlled promises, not sleeps.

## 4. Tables

- One owner for table state (URL, controlled state or atoms), never a mix. URL restores filters, sort,
  page and search after reload and back/forward.
- Server-owned data means server row models; `getRowId` when rows reorder, select or edit; stable
  `columns` and `features`; `autoResetPageIndex` behaviour intended.
- Distinct loading, empty, no-results, error and unauthorized states.
- "Select all" states its scope; destructive bulk actions confirm with a count and handle partial
  failure.
- Server sort and filter keys are allowlisted; an unknown key is rejected.
- Column persistence has a versioned schema. Cells format by locale.
- Virtualise (`@tanstack/vue-virtual`) only with measured DOM cost; worker row models are experimental;
  devtools never ship to production; avoid `stockFeatures` in new code.

## 5. Accessibility — WCAG 2.2 AA

- Native elements and landmarks; skip link; heading order; page titles; `lang` and `dir` follow locale.
- Names for every control; `aria-describedby` for hints and errors; `aria-invalid` only when invalid;
  error summary and focus strategy.
- Keyboard-complete; visible focus; no positive `tabindex`; dialogs trap, close on Escape and restore
  focus; focus not obscured by sticky layers; target size.
- After an Inertia visit move focus to the main heading and announce; keep live regions in the
  persistent layout; no announcements on polling.
- Tables: `<caption>` or `aria-labelledby`, `th scope`, `aria-sort` on sortable headers only, per-row
  checkbox names, indeterminate select-all, named pagination, polite result counts. `role="grid"` only
  with the full APG keyboard model. Virtualised rows expose `aria-rowcount` / `aria-rowindex`.
- Often missed: 1.3.4 orientation · 2.1.4 character shortcuts · 2.2.1 timing · 2.2.2 pause ·
  2.5.1–2.5.4 pointer and motion alternatives · label-in-name · 3.2.6 consistent help · 3.3.4 error
  prevention · 3.3.7 redundant entry · 3.3.8 accessible authentication (allow paste).
- Contrast (text and non-text), 200% and 400% zoom, text spacing, forced colours, reduced motion,
  drag alternatives.
- axe in jsdom is partial. Record what was tested manually (keyboard, screen reader) and what was not.

## 6. Performance and bundle

- Measure first: LCP, INP, CLS, long tasks; INP in the field with `web-vitals/attribution` and Long
  Animation Frames. Profile with 4–6× CPU throttling.
- Lazy page glob (never `eager: true`), dynamic import of heavy exports and widgets, duplicated Vue
  copies (`npm ls vue`), barrel imports, dev tools absent from the production manifest, Vue build flags
  set on purpose, source-map policy.
- Compare compressed sizes before and after. No visualiser installs during an audit.
- LCP image and font strategy; third-party scripts; layout shifts.

## 7. Forms, exports, i18n

- Server errors mapped to fields; input preserved on failure; uploads validated both sides with
  progress and cancel.
- Large exports are generated server-side and streamed; object URLs revoked; authorization checked.
- `Intl` for dates and numbers, no concatenated sentences, timezone and date-range handling, RTL and
  long-string layouts.

## 8. Security

- `v-html` sinks (sanitised, attacker-controlled?), unvalidated `:href` and redirects,
  `rel="noopener noreferrer"`, no tokens or PII in web storage, query keys or logs, permission checks
  that are UX only, CSRF on plain `fetch`, lockfile and advisory review.

## 9. Testing and observability

- Vitest + Vue Test Utils for composables, stores and components; Laravel feature tests for contracts
  and authorization; regression test per defect. Playwright is planned, not installed: report E2E as
  not verified.
- Error handling wired once (`app.config.errorHandler`, `error`, `unhandledrejection`); reports carry
  release, route and correlation id without PII; classify abort, 419, 401/403, chunk-load, validation
  and real errors; chunk 404 after a deploy offers a reload; hidden source maps. Do not assume a
  monitoring vendor exists.
- Debug by tracing source → validation → state owner → computed → DOM; fix where the value first goes
  wrong.

## 10. Do not report

- `v-html` without checking sanitisation and attacker control.
- Optimisations with no profile; `manualChunks` or a new library as a default fix.
- An old version with no security, compatibility or support impact.
- A component "unused" that is referenced from a template or auto-import.
- Missing ARIA on a correct native element.
- A missing interface or abstraction for a single implementation; coincidental duplication.
- A race with no execution path.
