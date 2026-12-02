---
description: Evidence-based staff-level audit and migration playbook for Vue 3.5, TypeScript, Laravel, Inertia.js, Pinia, Pinia Colada and TanStack Table Vue v9. Uses codebase-memory-mcp graph-first discovery, profiles re-renders, bundles, memory leaks and race conditions, audits production debugging and real WCAG 2.2 AA, produces a PASS/FAIL/WARN report with file:line evidence, and verifies all recommendations against the installed versions.
---

# Vue Frontend Audit & Migration Playbook

## Staff / Senior Frontend Engineer — Laravel + Inertia.js

**Audit target:** `$ARGUMENTS`. When no argument is supplied, audit `resources/js/`: pages, layouts, components, composables, stores, API clients, styles, tests, and the Laravel/Inertia integration points that affect frontend behavior. Expand the scope only when execution paths require it.

**Mode:** Read-only by default. Do not edit, create, or delete project files, install dependencies, run migrations, or mutate production. The only file an audit may create is its report (see Required output). Implementation is allowed only when the user explicitly authorizes it; until then, produce findings and a plan.

**Target stack:** Vue 3.5.x, TypeScript, Laravel, Inertia.js, Vite, shadcn-vue (Reka UI), Pinia, and Pinia Colada for server state (`@tanstack/vue-query` is not used). Headless data tables use `@tanstack/vue-table` v9.x with `@tanstack/vue-virtual` for virtualization when the dataset requires it.

**Primary goal:** Audit and plan a safe migration to Vue 3.5, improve runtime performance, accessibility, reliability, security, debuggability, and maintainability. Produce an actionable English-language report. Do not assume the repository's current stack or dependency versions.

**Operating principle:** Evidence before opinions. Measure before optimizing. Prefer the smallest complete change. Preserve established architecture unless there is demonstrable technical value in changing it.

**Browser automation status:** Playwright is not part of the current toolchain and is scheduled to be incorporated in a later phase. Do not require it, install it, or claim Playwright-based results. Report end-to-end and browser-automation coverage as a known gap and list the pending Playwright adoption in the action plan.

**Migration state:** if the repository still renders React, say so in the executive summary, audit the Vue migration readiness against `docs/VUE-MIGRATION.md`, and apply `.opencode/skills/frontend/SKILL-REACT-LEGACY.md` to the existing `.tsx` code. Do not report React code as a Vue defect.

**Section map (single source of truth):** §1 discovery and versions; §2 stack and architecture rules; §3 performance, rendering, memory and concurrency; §4 accessibility, security, testing and observability; §5 principles and architecture quality; §6 evidence and severity; §7 report; §8 verification lens. §8 must not introduce rules that contradict §2–§4.

---

# MANDATORY CODEBASE MEMORY WORKFLOW

**Primary discovery tool: `codebase-memory-mcp`.**

Use its indexed knowledge graph as the primary code-discovery mechanism. Minimize unnecessary file reads, grep operations, repeated queries, and context consumption without sacrificing correctness.

This workflow is mandatory for every repository audit and implementation task. Never claim that an MCP tool was used unless it was actually discovered and invoked.

## 1. Initialize Context

Before exploring source code:

1. Discover available `codebase-memory-mcp` tools and inspect their actual schemas.
2. Call `list_projects` when project identity is uncertain.
3. Check `index_status`.
4. Inspect `get_architecture` to understand modules, dependencies, entry points, and project conventions.
5. Check index freshness and coverage before trusting graph results.
6. If the index is missing or stale, use `index_repository` or the appropriate incremental indexing operation.
7. Record the repository identity, detected framework versions, index timestamp/status, and coverage limitations.

Do not re-index a healthy, current project unnecessarily.

## 2. Graph-First Discovery

Always query the graph before reading source files.

Use tools progressively:

1. `search_graph`: Find relevant Vue components, composables, Pinia stores, queries, mutations, API clients, services, controllers, routes, policies, models, jobs, and tests.
2. `trace_path`: Understand inbound/outbound dependencies and end-to-end execution paths.
3. `get_code_snippet`: Inspect only relevant implementations.
4. `search_code`: Find references, call sites, string usages, and relationships missing from the graph.

Prefer narrow, targeted queries over broad searches.

For dependency-injected Laravel classes, explicitly search constructor references, container bindings, service providers, middleware, route definitions, and call sites when necessary.

Trace representative user journeys end-to-end, for example:

- Browser interaction → Vue component → composable/store/query → HTTP or Inertia visit → Laravel route/controller → policy/service/model → response → UI update.
- Form submission → validation → server errors → Inertia props → focus/error announcement.
- Search/filter changes → URL state → request → cancellation/stale-response protection → result rendering.
- Authentication/authorization changes → shared props → navigation state → server-side enforcement.

**Never assume a symbol is unused because the graph reports no callers.**

## 3. Direct File Reading Policy

Read files directly only when:

- The graph does not contain sufficient information.
- Exact implementation details or line numbers are required.
- Inspecting routes, configuration, migrations, Blade templates, Vue templates, CSS, Vite configuration, or unsupported file types.
- Verifying framework conventions or runtime behavior.
- Reviewing modifications, lockfiles, build output, or tests.
- Confirming security-sensitive behavior.
- Validating an alleged issue against the actual source.

**Vue SFC limitation:** the graph may not fully resolve `.vue` single-file components. `<template>` usage, `defineProps`/`defineEmits`/`defineExpose`, slots, auto-imported components, and template-only references can be missing from call graphs. Never conclude that a component, prop, emit, or composable is unused from graph evidence alone. Read the `.vue` file directly, check the template and style blocks, run `check_index_coverage` on every cited `.vue` path, and state the coverage limitation in the report.

When reading files:

- Prefer targeted line ranges and relevant sections.
- Never read entire large files if a snippet is sufficient.
- Avoid rereading content already retrieved.
- Use targeted diffs after modifications.
- Inspect generated output only when it answers a concrete question.

For every important finding, verify the actual source before reporting it.

## 4. Existing Architecture & Reuse

Before creating or changing anything:

1. Find the closest existing module.
2. Inspect its implementation, dependencies, tests, and conventions.
3. Trace related execution paths.
4. Reuse established patterns when appropriate.
5. Avoid introducing new layers, repositories, interfaces, abstractions, stores, composables, or services without measurable architectural value.
6. Identify the existing source of truth for each kind of state before adding another state/cache layer.
7. Check whether Inertia already provides the required behavior before introducing a client-side replacement.

Respect existing project rules and architecture decisions.

## 5. Implementation Workflow

When implementation is explicitly requested:

1. Understand the complete dependency graph.
2. Identify affected modules and potential regressions.
3. Inspect relevant implementations and tests.
4. Implement the smallest complete solution.
5. Add or update unit, component, integration, and accessibility tests as appropriate. End-to-end and browser-automation tests are deferred to the planned Playwright phase.
6. Run targeted tests and relevant quality checks.
7. Review the final diff.
8. Re-index affected files when necessary.
9. Validate graph coverage and changed-file relationships.
10. Report exactly what changed and which checks passed, failed, or could not run.

Do not assume Git-based change detection includes uncommitted changes.

Use `detect_changes` when available, but manually inspect uncommitted diffs and changed files as needed.

For a migration, use incremental, reversible phases. Do not combine a Vue major/minor migration, state-management replacement, UI rewrite, and broad refactor into one unreviewable change.

## 6. Token & Context Optimization

**Optimize context consumption, not correctness.**

- Graph first, snippets second, direct reads last.
- Search only for relevant symbols and relationships.
- Limit graph result sizes and pagination.
- Avoid repeated architecture queries within the same task.
- Avoid duplicate searches for the same symbol.
- Do not retrieve complete dependency trees when a local execution path is sufficient.
- Do not dump entire directories or large files into context.
- Reuse previously verified findings within the current task.
- Avoid redundant MCP calls and unnecessary documentation retrieval.
- Use grep only for targeted verification or graph gaps.

Never omit critical dependencies, security checks, tests, accessibility checks, or validation merely to save tokens.

## 7. Graph Reliability & Fallback

The graph is a navigation and discovery aid, not an absolute source of truth.

Verify important relationships against source code.

When the graph is incomplete, stale, unsupported, or inconsistent:

1. Identify the missing information.
2. Use `search_code`, grep, or targeted file reads.
3. Cross-check the actual implementation.
4. Report any remaining uncertainty.
5. Do not infer missing callers, runtime behavior, or dependency injection wiring.

Never invent graph relationships or claim a tool was used without an actual invocation.

## 8. Final Verification Report

At the end of every task, report:

- Graph status, freshness, and coverage.
- Graph tools actually used.
- Relevant modules and dependencies discovered.
- Files read directly and why.
- Grep/search fallbacks and why they were necessary.
- Tests and quality checks executed.
- Files changed, if implementation was requested.
- Re-indexing and graph coverage validation.
- Remaining limitations or unverified relationships.
- Which version-specific documentation sources were consulted.

**STRICT RULE: Never sacrifice correctness, security, accessibility, or testing for token savings.**

---

# FRONTEND AUDIT

## 1. Project Discovery, Rules & Version Verification

Before auditing:

- Read `AGENTS.md`, repository rules, `.opencode/rules/`, `.agents/`, OpenCode configuration, and applicable team conventions.
- Inspect `package.json`, the package-manager lockfile, `composer.json`, `composer.lock`, `tsconfig*.json`, `vite.config.*`, `resources/css/app.css`, and relevant Laravel configuration.
- Detect exact installed versions of PHP, Laravel, Inertia server adapter, `@inertiajs/vue3`, Vue, `@vue/compiler-sfc`, TypeScript, Vite, `@vitejs/plugin-vue`, Pinia, Pinia Colada, `@tanstack/vue-table`, `@tanstack/table-core`, `@tanstack/vue-virtual`, table/virtualization devtools, testing libraries, lint tools, and UI primitives.
- Determine whether the application uses Vue 3.5 already, an earlier Vue 3 release, or mixed/incompatible Vue packages.
- Identify SSR versus client-only rendering, hydration, page resolution, asset versioning, and deployment topology.
- Inspect available project skills and load relevant skills using the host's actual tools, including the repository's principles skill when present (for example `.opencode/skills/PRINCIPLES/SKILL.md`).
- Discover available MCP integrations and their real schemas. Use Context7 for version-matched documentation, Tavily or web search for recent releases/advisories, and Firecrawl only when deeper extraction is required and available.
- Verify peer dependency ranges and lockfile resolution before recommending any package upgrade.
- Check Node.js and package-manager versions against the actual Vite/Laravel toolchain.

**Never assume a dependency, API, MCP, feature, or framework version is installed or enabled. Never claim documentation was verified if it was not accessed.**

### Vue 3.5 version policy

As of 2026-12-02, the official Vue core changelog lists Vue 3.5.46 as a stable 3.5 release. Treat this as a research snapshot, not an instruction to blindly pin that version. Verify the latest compatible patch release, security advisories, and ecosystem peer ranges at implementation time.

- Target Vue 3.5.x if the migration requirement is specifically Vue 3.5.
- Keep `vue` and `@vue/compiler-sfc` compatible and aligned.
- Verify `@vitejs/plugin-vue`, Inertia's Vue adapter, test utilities, component libraries, and SSR runtime compatibility.
- Do not jump to a prerelease/minor line such as Vue 3.6 RC unless explicitly approved.
- Review Vue 3.5 features only where they solve a real problem: reactive props destructure, `useTemplateRef`, `useId`, `onWatcherCleanup`, improved reactivity, and custom-element/hydration capabilities.
- Do not rewrite working code merely to adopt new syntax.

### Verified package snapshot (2026-12-02)

Latest stable versions confirmed against the npm registry on 2026-12-02. This is a research baseline, not a pin: verify the project's lockfile, peer ranges, and the published changelog before recommending or installing anything.

| Package                        | Latest stable | Audit note                                                    |
| ------------------------------ | ------------- | ------------------------------------------------------------- |
| `vue`                          | 3.5.46        | Vue 3.6 is still RC; do not jump lines without approval       |
| `@inertiajs/vue3`              | 3.11.0        | Must match the installed Inertia server adapter's major       |
| `pinia`                        | 4.1.0         | Verify peer range against the installed Vue before upgrading  |
| `@pinia/colada`                | 2.0.0         | `invalidateQueries` no longer rejects on refetch errors       |
| `reka-ui`                      | 2.12.0        | Primitive layer under shadcn-vue                              |
| `typescript`                   | 6.0.3         | Latest is 7.0.2, but `vue-tsc` (3.3.14) cannot run on it      |
| `@tanstack/vue-table`          | 9.3.1         | v9 line, published 2026-10-12; `useVueTable` no longer exists |
| `@tanstack/vue-table-devtools` | 9.3.2         | Development only; must not ship in the production bundle      |
| `@tanstack/vue-virtual`        | 3.13.57       | Rendering strategy for large rows/columns, not a row model    |

Do not report a version as "outdated" solely because a newer release exists. Report it only when the gap causes a supported-operation, security, compatibility, or measurable performance problem.

#### Version detection commands

Detect the package manager from the lockfile before running anything; never mix package managers in one project.

```sh
node --version
npm --version # or pnpm --version / yarn --version / bun --version
php --version
composer show laravel/framework
npm ls vue @vue/compiler-sfc @inertiajs/vue3 pinia @tanstack/vue-table --depth=0
npx vue-tsc --version
```

- These commands are read-only. Do not run install, update, or audit-fix commands during an audit.
- Record the package manager and Node/PHP versions; a mismatch between local and CI is a common source of "works on my machine" failures.
- Prefer the project's own scripts when they exist (`npm run types:check`, `composer test`) instead of inventing commands.

### Linting & Static Analysis

- Detect existing ESLint, Oxlint, `eslint-plugin-vue`, `typescript-eslint`, Prettier, Stylelint, and Vue-specific rules before recommending changes.
- Check Vue SFC parser support, TypeScript support, template type checking, accessibility lint rules, and import boundaries.
- Review disabled, missing, conflicting, or overly permissive rules.
- Prefer one coherent lint pipeline; do not run overlapping linters without a clear reason.
- Consider `vue-tsc --noEmit` for Vue SFC type checking when compatible with the project's TypeScript/tooling versions.
- Never replace or modify lint configuration during a read-only audit.

### Mandatory MCP & Documentation Verification

Before auditing, inspect all available MCP servers and their exposed tools.

Use the native environment's MCP/tool discovery capabilities to identify available integrations and their actual invocation schemas.

**Documentation priorities:**

1. Vue 3.5 official documentation and changelog.
2. Laravel documentation matching the installed Laravel major.
3. Inertia documentation matching both server adapter and Vue client adapter versions.
4. Pinia, Pinia Colada, shadcn-vue and Reka UI documentation.
5. TanStack Table Vue documentation matching the installed major version (v9 requires the `tableFeatures` API).
6. TypeScript, Vite, Vue Test Utils, Vitest, TanStack Virtual, and browser platform documentation. Playwright documentation becomes relevant only when the planned browser-automation phase is approved.
7. WCAG 2.2, WAI-ARIA Authoring Practices, and axe-core guidance.
8. Security advisories and official release notes.

MCP execution rules:

1. Discover available tools before using them.
2. Verify actual names, parameters, and capabilities.
3. Invoke tools using their native schemas.
4. Never invent MCP names, endpoints, parameters, or results.
5. Do not assume an MCP is configured merely because it is mentioned here.
6. Use installed dependency versions as the primary reference.
7. Cross-check important breaking changes against official sources.
8. Avoid redundant searches when authoritative documentation already answers the question.
9. If an MCP is unavailable, use another available authoritative source.
10. Clearly report which MCPs were actually used and which were unavailable.

Before reporting version-sensitive findings, verify the relevant API or behavior against documentation whenever an appropriate source is available.

Do not report deprecated APIs, compatibility problems, or migration requirements based exclusively on model knowledge.

---

## 2. Version-Aware Technical & Architectural Audit

Apply rules only when relevant to the detected stack.

### Vue 3.5 & Composition API

Audit:

- `<script setup lang="ts">` conventions and component contracts.
- Correct use of `ref`, `reactive`, `computed`, `shallowRef`, `readonly`, `toRef`, and `toRefs`.
- Reactive props destructuring semantics in Vue 3.5; identify assumptions that would break if the project supports older Vue versions.
- `watch` versus `watchEffect`; avoid watchers when a computed value or direct event flow is clearer.
- `onWatcherCleanup` registration timing and cleanup behavior, verified against the installed Vue version.
- Lifecycle cleanup using `onScopeDispose`, `onUnmounted`, and effect scopes where appropriate.
- Template refs and `useTemplateRef` only when supported by the installed version.
- Stable and unique keys in `v-for`; avoid array indexes for reorderable stateful rows.
- Correct use of `v-if`/`v-show`, slots, emits, fallthrough attributes, and `defineModel`.
- Async components, `<Suspense>`, `<KeepAlive>`, Teleport, and hydration behavior where used.
- Avoid deeply reactive wrapping of large immutable API payloads when profiling shows overhead; evaluate `shallowRef`/`shallowReactive` with immutable update discipline.
- Avoid unnecessary component abstraction and prop drilling, but do not flatten useful domain boundaries.
- Avoid mutating props and avoid side effects during computed evaluation/render.
- Check composables for hidden global state, invalid lifecycle usage, and unsafe reuse across component instances.

Do not assume Vue needs React-style memoization. Vue's compiler and fine-grained reactivity work differently. Profile actual update paths before changing component structure.

### Composable and Component Contracts

- Composables accept `MaybeRefOrGetter<T>` for reactive inputs and normalize with `toValue()`, or document that they accept only plain values. Mixing the two silently breaks reactivity.
- Return `readonly()` refs and explicit actions; never expose internal mutable state that callers can mutate behind the composable's back.
- Type injected values with `InjectionKey<T>`; use `Symbol` keys, provide a default, and fail loudly when the dependency is missing.
- Create watchers and effects inside the composable's synchronous setup scope so they dispose with the component. Use `onScopeDispose` for cleanup that must also run outside components.
- Composables must be SSR-safe: no direct `window`/`document` access during setup unless guarded by `onMounted` or an environment check.
- Components: use `defineModel()` for `v-model`, `defineOptions()` for `name`/`inheritAttrs`, and explicit `defineProps`/`defineEmits` types. Avoid implicit attribute fallthrough on multi-root components; declare `inheritAttrs: false` and bind deliberately.
- Slots are an API: name them, type them, and document fallbacks. Do not use slot presence as a hidden boolean contract.
- Avoid global component registration when it defeats tree-shaking; prefer explicit imports unless the project has a documented auto-import strategy.

### Internationalization, Locale and RTL

- Verify `<html lang>` and `dir` are correct and updated when the locale changes; a static `lang="en"` on a Spanish page breaks pronunciation and translation.
- Use `Intl.DateTimeFormat`, `Intl.NumberFormat`, and `Intl.RelativeTimeFormat` instead of hand-rolled formats or locale-blind libraries.
- Check pluralization, gender, and interpolation; concatenated strings are an i18n bug even when they look fine in one language.
- Validation messages and Inertia error props must be localized on the server or mapped through the message catalog, not hard-coded in components.
- A locale change must update document metadata, date/time formatting, first day of week, and any cached formatted values.
- RTL: audit logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline`), icon direction, and keyboard arrow semantics.
- Test at least one long-string locale (for example German) and one RTL locale; layout must not clip or overlap.
- Screen-reader announcements must use the active locale; do not mix languages inside one live region.

### TypeScript

- Verify `strict: true`, `strictNullChecks`, `noImplicitAny`, and appropriate module/target settings.
- Detect unjustified `any`, unsafe assertions, implicit any, `@ts-ignore`, and unjustified `@ts-expect-error`.
- Audit discriminated unions, generics, API DTOs, Inertia page props, form schemas, event handlers, component props/emits, and query keys.
- Keep Laravel response DTOs and frontend contracts explicit; validate untrusted server/client boundaries at runtime where needed.
- Avoid duplicating generated types manually if the repository already has a trusted generation workflow.
- Check typed route helpers such as Wayfinder only if installed and used; do not require adoption.
- Avoid using TypeScript types as runtime validation or authorization.

### Laravel & Inertia.js

- Verify the installed Inertia server and Vue adapter versions independently.
- Audit navigation, partial reloads, deferred props, prefetching, polling, infinite scrolling, state preservation, forms, validation, error handling, history, and asset versioning using APIs supported by the installed version.
- Prefer native Inertia primitives for Laravel-owned page data and conventional CRUD flows.
- Evaluate whether a separate API request is genuinely needed or duplicates an Inertia visit.
- Check duplicate requests, payload size, request cancellation, stale responses, optimistic updates, and URL synchronization.
- Audit shared props: avoid globally serializing large or sensitive objects on every request.
- Inspect Laravel controllers, middleware, policies, gates, routes, validation, resources/transformers, and authorization whenever frontend behavior depends on them.
- Confirm server authorization independently; hiding a button or route in Vue is never an authorization boundary.
- Review CSRF/session cookie behavior and credential handling for any separate API client.
- Avoid caching user-specific or permission-sensitive Inertia data across users or sessions.
- Review error/flash props, validation focus, and announcement behavior after Inertia navigation.
- Verify SSR only if enabled; do not add SSR solely as a generic optimization.

### State Ownership: Inertia, Pinia, and Server-State Cache

Create an explicit state ownership map:

| State type                                             | Preferred owner                       |
| ------------------------------------------------------ | ------------------------------------- |
| Laravel-owned page data and normal navigation          | Inertia page props                    |
| URL filters, sorting, pagination, shareable view state | URL/query parameters + Inertia visits |
| Local transient UI state                               | Component refs/computed               |
| Cross-page client preferences, drawers, wizard state   | Pinia                                 |
| Independent API-backed async data                      | Pinia Colada                          |
| Authentication and authorization truth                 | Laravel session, policies, gates      |

Rules:

- Do not copy every Inertia prop into Pinia.
- Do not cache the same resource in Inertia props and a query cache without a documented freshness/invalidation contract.
- Avoid storing derived state that can be computed.
- Avoid using Pinia as a general-purpose replacement for Inertia page props.
- Avoid persisting sensitive state to localStorage/sessionStorage.
- Define ownership, lifetime, reset behavior, and invalidation for each shared store.
- Reset user-specific client state on logout/account switch; test cross-user leakage in shared-browser scenarios.
- Use stable entity IDs and normalized structures only when they materially simplify updates.

### Pinia

- Keep stores domain-oriented and small enough to reason about.
- Separate UI/client state from remote server state.
- Avoid actions that hide unrelated network orchestration or mutate unrelated stores.
- Avoid circular store dependencies and import-time store access outside a valid Pinia context.
- Use `storeToRefs()` when destructuring reactive state.
- Define persistence allowlists, versioning, migration, and logout clearing if persistence is installed.
- Never persist secrets, session cookies, access tokens, or sensitive personal data in browser storage.
- Check SSR isolation: create a Pinia instance per request; never share user state across SSR requests.

### Server State: Pinia Colada

The project decision is **Inertia props for page data, Pinia Colada for independent async state**. `@tanstack/vue-query` installed beside it is a finding.

Verify: `key`/`query` (not `queryKey`/`queryFn`), `signal` passed to the transport, deliberate `staleTime`/`gcTime`, no query defined inside a long-lived store, error handling that does not rely on `invalidateQueries` rejecting (2.x), and cache cancellation plus removal on logout. Retry and auto-refetch need plugins; do not assume they exist.

#### Query design standards

- Centralize query key/key-factory conventions and API functions.
- Include all variables that affect the response in the query key.
- Use stable, serializable keys; include tenant/account/user scope where data differs by identity.
- Define `staleTime`, garbage collection, retry, refetch-on-focus/reconnect, and polling deliberately.
- Avoid aggressive retries for non-idempotent operations.
- Never blindly retry mutations that may have already succeeded on the server.
- Invalidate only affected query families after mutations; avoid global invalidation as a default.
- Use optimistic updates only when rollback and concurrent mutation behavior are correct.
- Handle loading, empty, stale, error, offline, and cancellation states distinctly.
- Avoid placing secrets or raw credentials in query keys, logs, or Devtools.
- Do not use the query cache as an unbounded event log.
- Use per-request cache/client instances during SSR; never share server caches between users.
- Define a clear logout/account-switch cache-clearing policy.
- Measure cache memory and long-session behavior.

### Data Tables: TanStack Table Vue

**Applies when `@tanstack/vue-table` is installed or a table-heavy screen exists.** Headless tables are an architectural commitment, not a default upgrade. Audit whether the current table causes correctness, accessibility, or measured performance failures before recommending the library or a major-version move.

#### Version policy

As of the 2026-12-02 research snapshot, `@tanstack/vue-table` 9.3.1 is the latest stable release (published 2026-10-12), with `vue >= 3.2` as its peer dependency. The v9 line is a breaking API line:

- `useVueTable` and the `get*RowModel` table options do not exist in v9.
- Never apply v8 snippets to a v9 project or v9 snippets to a v8 project. Detect the installed major version from `package.json` and the lockfile first.
- v8 remains valid for working applications. Migrate only with a concrete driver — maintenance, tree-shaking, the new state model, or devtools — and a phased, reversible plan.
- Do not pin 9.3.1 blindly. Verify the latest compatible patch, peer ranges, and any advisory at implementation time.

#### v8 → v9 API mapping (verify against the installed version)

| v8                                              | v9                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| `useVueTable(options)`                          | `useTable({ features, columns, data, ...options })`                            |
| `getCoreRowModel: getCoreRowModel()`            | Built in; no option                                                            |
| `getSortedRowModel()` / `getFilteredRowModel()` | `createSortedRowModel()` / `createFilteredRowModel()` inside `tableFeatures()` |
| `sortingFns` / `filterFns`                      | `sortFns` / `filterFns` inside `tableFeatures()`                               |
| Features implied by the options passed          | Explicit `rowSortingFeature`, `rowPaginationFeature`, ... registration         |
| —                                               | `stockFeatures` shortcut reproduces v8-like "everything included" behavior     |
| —                                               | `createTableHook()`, `tableOptions()`, `metaHelper<T>()`                       |
| —                                               | `key` option registers the table with the devtools                             |
| (none)                                          | `atoms` option for externally owned TanStack Store atoms                       |

```ts
const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
});

const table = useTable({ key: 'orders-table', features, columns, data });
```

Never paste this snippet into a v8 codebase. If the project is on v8, read the v8 documentation and treat v9 names as unavailable.

#### Audit checklist

**State ownership**

- Pagination, sorting, filters, and search belong in the URL and the Laravel query (Inertia partial reload) when the dataset is server-owned. Do not mirror them into a client cache "for convenience".
- Client-side row models are correct only when the full dataset legitimately belongs in the browser. Flag `getRowModel()` over an unbounded array arriving as an Inertia prop.
- Define exactly one owner for table state: URL, `initialState`, controlled `state` + `on[State]Change`, or v9 `atoms`. Mixing all four produces contradictory UI and stale-state reports.
- On v9, read state through `table.atoms.<slice>.get()` or `table.store`; do not copy slices into local refs and forget to write them back.
- `autoResetPageIndex` silently resetting to page 1 after a filter or sort change is a common UX bug. Verify intent.

**Identity and rendering**

- Provide `getRowId` when rows can reorder, be selected, or be edited. Index-based ids corrupt selection and expansion across refetches.
- Keep `columns` referentially stable (module scope or `shallowRef`), not rebuilt on every render; column identity drives header and cell work.
- Keep `data` stable or replace it immutably. Wrapping large payloads in `reactive()` adds deep-proxy cost on every access; prefer `shallowRef` plus whole-array replacement when profiling shows overhead.
- Do not recreate `tableFeatures(...)` inside a render path or per row.
- Key rows from `row.id`, never from the row index.

**Performance**

- Measure sort, filter, and paginate cost on the largest realistic dataset before optimizing anything.
- Virtualization is a rendering strategy, not a row model. Apply it only when §3 measurement justifies it, and never as a replacement for server-side pagination.
- v9's worker row models (`@tanstack/vue-table/experimental-worker-plugin`) move filtering, grouping, and sorting off the main thread. Treat them as experimental: verify the version, bundle impact, SSR behavior, and fallback before recommending them.
- Register only the features used. `stockFeatures` is convenient and larger; measure the actual chunk delta.
- Never present the vendor's v9 benchmarks as this project's result. Reproduce with a profile.

**Operations**

- Server-side sort and filter keys must be validated against an allowlist on the Laravel side. An unknown column must be rejected, not silently ignored.
- Distinguish loading, empty dataset, no results for the current filters, error, and unauthorized. Each state needs different copy and a different recovery action.
- Define whether selection is page-local or dataset-wide. "Select all" must state its scope, and bulk actions need the full id set, not just the visible page.
- Destructive bulk actions need confirmation with an affected count, partial-failure handling, and a reconcile or refetch after success.
- Saved views must be URL-encodable, shareable within the same permission scope, and never restore another user's filters.
- Export: prefer server-side generation for large datasets, stream the response, apply the current filters and sort, and verify authorization independently.
- Column sizing, visibility, and pinning persistence need a versioned schema, handling for removed columns, and a stable first paint.
- Cells must format dates, numbers, currency, and status labels with the app locale; raw ISO strings in the UI are a defect.
- A table URL must restore filters, sort, page, and search after reload and browser back/forward.
- Changing page size resets the page index intentionally, and the reset must be visible to the user.

**Accessibility**

- Prefer native `<table>` semantics. Use `role="grid"` only when the full APG grid keyboard model is implemented; a half-implemented grid is worse than a plain table.
- Name the table (`<caption>` or `aria-labelledby`) and use `<th scope="col">` / `<th scope="row">` correctly.
- Expose sort state with `aria-sort="ascending|descending|none"` on exactly the sorted header, and give the sort control an accessible name that does not depend on a ▲/▼ glyph.
- Selection checkboxes need per-row accessible names; the select-all control must expose its indeterminate state.
- Virtualized rows remove off-screen content from the accessibility tree. Verify total-count and position semantics and never rely on the DOM as the only source of row context.
- Full table accessibility requirements are in §4; test at 200%/400% zoom and with a screen reader.

**Debugging**

- v9: pass `key` and call `useTanStackTableDevtools(table)` from `@tanstack/vue-table-devtools`, loaded only in development. Verify the devtools package and its panel do not enter the production bundle.
- v8: table state is a frequent cause of "stale UI" reports; log `table.getState()` transitions in development, never in production.

Do not rewrite a working table to TanStack Table during a read-only audit. Report the gap, the risk, and the migration cost.

### Laravel Forms and Validation

- Prefer Inertia's form helpers for normal Laravel form submissions where appropriate.
- Keep client-side validation for usability, but treat Laravel validation as authoritative.
- Map server validation errors to controls and error summaries.
- Preserve user input on validation failure without leaking it across identities.
- Prevent accidental double-submit; model pending state and disable only the relevant action.
- Ensure failed submissions restore focus to the error summary or first invalid field according to the UX pattern.
- Preserve accessible labels, descriptions, required indicators, and error associations.
- For file uploads, validate size/type on both sides, show progress, and handle cancellation/retry safely.
- With Inertia `useForm`, use `transform` for DTO shaping, `reset`/`clearErrors` on new attempts, and map server `errors` by field. Do not hand-roll a parallel form state layer.

---

## 3. Performance, Rendering, Concurrency & Resource Lifecycle

### Rendering and reactive update profiling

Investigate actual update behavior rather than counting renders or adding memoization blindly.

- Use Vue DevTools component inspection and performance profiling where available.
- Use Chrome/Edge Performance panel, Performance Monitor, Memory panel, and CPU throttling to reproduce expensive paths.
- Use Vue performance markers where configured and supported.
- Record a baseline before changing code.
- Identify components with high update frequency, expensive computed work, deep watchers, large prop objects, unstable list identity, or unnecessary subscriptions.
- Trace the source of each reactive dependency that triggers an update.
- Check broad Pinia store subscriptions and components that read more state than they need.
- Avoid deep watchers over large objects unless required.
- Prefer computed derivation to duplicated mutable state.
- Stabilize expensive derived values only when profiling proves repeated work is material.
- Use `shallowRef` for large immutable datasets only with immutable replacement semantics.
- Virtualize large tables/lists when DOM size and interaction profiling justify it.
- Use stable `:key` values and avoid index keys for reorderable or stateful lists.
- Evaluate `v-memo` only for measured hot paths; it is not a default optimization.
- Avoid expensive synchronous work in render, watchers, and event handlers.
- Move CPU-heavy work to Web Workers only when profiling shows main-thread blocking and the serialization/worker cost is justified.

#### Concrete Vue profiling mechanics

- Set `app.config.performance = true` in development to get component init/render/compile timing marks in the browser Performance panel.
- Use Vue DevTools "Highlight updates" plus the component inspector to see which components update and which reactive dependency changed.
- Use `onRenderTracked` / `onRenderTriggered` in the suspect component to log the exact dependency that triggered a render. These are development-only diagnostics; never ship them as permanent logging.
- Distinguish "the component updated" from "expensive work repeated". A cheap component updating often is less costly than a slow computed re-evaluating once.
- Check prop identity, not only prop values: an inline object or array literal in the parent template updates the child even when the contents are equal.
- Audit `watch(..., { deep: true })` over large structures, getters that allocate (`filter().map()` inside a computed accessor), and `v-for` over arrays rebuilt during render.
- Use `shallowRef` with immutable replacement for large payloads, and `markRaw` for third-party instances (maps, charts, editors) that must not become reactive.
- Use `v-once` only for genuinely static subtrees and `v-memo` only on measured hot paths.
- Remember that `KeepAlive` keeps watchers and cached state alive; a deactivated component can still react unless it handles `onDeactivated`.
- Profile under CPU throttling (4–6×). Fast hardware hides work that users on mid-range devices feel.

#### INP and long-task attribution

- Measure INP in the field with `web-vitals/attribution` or the equivalent RUM API; the lab Performance panel does not represent real users.
- Use the Long Animation Frames (LoAF) API through `PerformanceObserver` to attribute blocking to a script, handler, or component update instead of guessing.
- Add custom `performance.mark()` / `performance.measure()` around Inertia navigations, route transitions, and expensive table operations so traces carry product-level names.
- Attribute input delay separately from presentation delay; a slow handler and a slow render need different fixes.
- Check third-party scripts (tag managers, chat widgets, analytics, maps) before rewriting application code; they are a frequent INP source.
- Verify the production build flags: `__VUE_PROD_DEVTOOLS__`, `__VUE_OPTIONS_API__`, and `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__` must be set intentionally, and the development Vue build must never ship.
- Confirm the LCP image strategy (`fetchpriority`, `srcset`, AVIF/WebP, intrinsic dimensions) and font strategy (`font-display`, preload, subsetting) when those elements are the LCP candidate.
- Treat consent banners and third-party embeds as performance and accessibility surfaces, not only legal ones.

**No performance claim without evidence:** include before/after metrics, profile screenshots or traces, test conditions, and the affected user journey.

### Data table and large-dataset rendering

- Count DOM nodes and measure interaction latency on sort, filter, page change, and row selection.
- Separate the cost sources: row-model computation, cell component rendering, layout/style recalculation, and network.
- Verify column-definition stability, row identity, and data replacement semantics before adding virtualization.
- Virtualize rows and/or columns with `@tanstack/vue-virtual` only when measurement shows DOM cost; do not virtualize small tables.
- Prefer server-side pagination, filtering, and sorting when the dataset exceeds what the browser should hold.
- Use v9 worker row models only after measuring main-thread blocking; the worker adds serialization, lifecycle, and debugging cost.
- Ensure loading and page transitions do not unmount the table and lose scroll or focus position.
- Measure memory after repeated filter/sort cycles; retained row objects indicate a store or cache leak.

### Bundle and loading performance

- Analyze production chunks, compressed transfer sizes, dependency duplication, and source maps.
- Identify large charting, editor, date, PDF, spreadsheet, image, and export dependencies.
- Use route/page-level dynamic imports through Inertia page resolution where appropriate.
- Lazy-load rarely used heavy features and modal-only dependencies.
- Verify Vite chunking and Laravel asset prefetch behavior for the installed versions.
- Inspect tree-shaking and ESM compatibility.
- Avoid broad barrel imports when they prevent effective tree-shaking.
- Avoid shipping development-only tools or Devtools in production.
- Check CSS size, unused CSS, font loading, image dimensions, responsive images, and layout shifts.
- Measure LCP, INP, CLS, TTFB, long tasks, and JavaScript execution cost on representative devices/networks.
- Use bundle visualizers only if installed or explicitly approved; do not add tooling automatically during an audit.
- Check that source maps are handled securely and intentionally in production.
- Define performance budgets by route/feature and monitor regressions in CI.

#### Bundle measurement mechanics

- Compare production builds before and after; record compressed (gzip/brotli) transfer size, not raw bytes.
- Run `npm ls vue @tanstack/vue-table @tanstack/table-core` to detect duplicated or multiple copies. Two Vue instances break reactivity, provide/inject, and double the payload.
- Use a visualizer only when it is already installed (`rollup-plugin-visualizer`, `vite-bundle-visualizer`). Otherwise report the proposal; do not install tooling during an audit.
- Verify Inertia page resolution is lazy: an `import.meta.glob` with `{ eager: true }` puts every page into the entry chunk.
- Verify devtools, test utilities, and mock data are imported behind `import.meta.env.DEV` and are absent from the production manifest.
- For TanStack Table v9, only the features registered in `tableFeatures()` should ship; `stockFeatures` and devtools packages inflate the chunk.
- Treat `manualChunks` as an experiment, not a default: a shared vendor chunk can delay every route.
- Check dynamic-import granularity; one giant vendor chunk delays first paint on every page.
- Verify `build.sourcemap` policy matches the error-reporting strategy: hidden maps for upload, never public source.
- `optimizeDeps` only affects the dev server; it is not a production optimization.

### Memory leaks and resource lifecycle

Audit every resource with a lifetime beyond a synchronous function:

- DOM event listeners and global listeners.
- `setTimeout`, `setInterval`, animation frames, and debounced/throttled callbacks.
- `MutationObserver`, `ResizeObserver`, `IntersectionObserver`.
- WebSocket, EventSource/SSE, BroadcastChannel, and custom subscriptions.
- RxJS subscriptions or third-party event emitters.
- Blob/object URLs (`URL.revokeObjectURL`).
- Workers and message ports.
- Media streams, audio/video tracks, and file handles.
- Detached DOM nodes, retained closures, large arrays, caches, and component references.
- `KeepAlive` component activation/deactivation and cached component state.
- Route changes, modal closure, repeated mount/unmount, and logout.

Verify cleanup on unmount, scope disposal, cancellation, and deactivation where appropriate. Ensure cleanup does not run too early for intentionally persistent resources.

#### Detection mechanics

- Take a heap snapshot, exercise the workflow 10–20 times, force GC, take a second snapshot, and compare. Look for retained `Detached HTMLElement` nodes, growing arrays, and closures that capture component state.
- Use the Allocation timeline or Performance Monitor to distinguish a steady state from a monotonic leak.
- Remember the Vue scope rules: watchers created during `setup` are disposed with the component; watchers created in async callbacks, module scope, or a detached `effectScope` are not.
- Use `onScopeDispose` in composables and an explicit `effectScope` for non-component consumers.
- Remove listeners with the same function reference, or use `AbortSignal`/`{ once: true }`. A mismatched reference is a silent leak.
- Verify observers are disconnected, timers cleared, animation frames cancelled, and object URLs revoked on every exit path, including error and cancel paths.
- Close `BroadcastChannel`, `WebSocket`, and `EventSource` on unmount and logout; reconnect backoff must stop on logout.
- Bound client caches: query `gcTime`, Pinia store reset on logout, `KeepAlive` `max`, and devtools history.
- In SSR, create per-request app, Pinia, and query-client instances; a module-level singleton leaks one user's state into another request.

#### Inertia history and retained payloads

- Inertia stores page objects in `history.state`. Large props remain retained across visits; inspect `window.history.state` size and entry count after a realistic session.
- Do not put large collections, base64 images, or full relationship graphs in shared props. Paginate, defer, or fetch on demand.
- Use `Inertia::encryptHistory()` where sensitive props would otherwise sit in history state, and `router.clearHistory()` on logout or account switch. Verify the installed version supports both.
- `preserveState` keeps component state across visits; confirm it does not retain rows or permissions the user no longer has.
- Deferred props, polling, and prefetching can keep previous data alive; bound the cache and clear it on unmount.
- Reset Pinia stores and the query cache on logout, and test two users in the same browser profile.
- Measure memory after 20–30 navigations, not after one.

### Async operations and race conditions

- Detect stale responses overwriting newer state.
- Check search/filter requests under rapid input and fast navigation.
- Check duplicate submissions, overlapping mutations, and concurrent edits.
- Use `AbortController` or the query library's cancellation mechanism when the operation is no longer relevant.
- Ensure abort signals are passed through to `fetch`/Axios or the selected transport.
- Use request identity/version guards when cancellation cannot guarantee ordering.
- Debounce user input only when it improves request volume/UX; do not debounce actions where immediate feedback is required.
- Throttle high-frequency events such as scroll/resize only when needed.
- Model pending/error/success/cancelled states explicitly.
- Prevent outdated requests from writing into state after component unmount, route change, or identity change.
- Define mutation conflict behavior: serialize, disable duplicate actions, use idempotency keys, or resolve conflicts on the server as appropriate.
- For optimistic updates, define rollback behavior when requests overlap or a newer server response arrives.
- Check URL query parameters, date ranges, locale, and timezone serialization.
- Test slow networks, offline transitions, retries, tab backgrounding, rapid navigation, and server timeouts.

#### Vue-specific cancellation and ordering mechanics

- Inside `watch`, pair each in-flight request with `onWatcherCleanup(() => controller.abort())` so a superseded value cancels its own request. Verify the cleanup also runs on unmount.
- The `AbortSignal` must reach the transport (`fetch(url, { signal })`, `axios.get(url, { signal })`). A wrapper that drops the options object silently defeats cancellation.
- Inertia v3: use `router.cancelAll()` (`router.cancel()` was removed) and cancel events, and ensure a cancelled visit cannot clear loading or error state owned by a newer visit.
- Cancellation does not guarantee ordering. Keep a monotonically increasing request token and ignore any response whose token is stale.
- Consume the provided `signal` in the Colada `query` function; a `query` that ignores it keeps working after the observer is gone.
- Use `placeholderData: (previous) => previous` deliberately; it hides flicker but also hides a slow or failing request.
- For mutations, disable the trigger while pending, use an idempotency key where the server supports it, and reconcile with the server response instead of assuming success.
- Test with controlled promises or network interception. `sleep`-based tests do not reproduce ordering bugs deterministically.

#### Inertia visit semantics

- Verify `preserveState`, `preserveScroll`, `replace`, `only`, and `except` are used deliberately; a full reload that resets a filter or scroll position is a defect.
- Inertia v2+ async visits must not race a later navigation. Confirm `router.cancelAll()` and the cancel callbacks leave loading state consistent with the newest visit.
- Callback order (`onSuccess`, `onError`, `onFinish`, `onCancel`) must not double-toast, double-navigate, or clear a newer request's state.
- `useForm().processing` (or the equivalent pending flag) must guard the submit handler, not only disable the button; Enter-key and programmatic submits bypass a disabled button.
- Reset `useForm` errors on a new attempt; stale server errors must not persist after a successful save.
- Multi-tab edits: detect `BroadcastChannel`/`storage` events or use server version checks. Two tabs editing the same record need a defined conflict policy.
- Optimistic updates must reconcile with the server response and roll back on 409/422, not only on network failure.
- Confirm `only`/partial reloads cannot overwrite newer local state with stale props.

### Inertia request and query-cache coordination

- Decide which requests are Inertia visits and which are independent API queries.
- Avoid firing a query request for data already included in the current Inertia page payload.
- Ensure partial reloads do not overwrite newer local filters or stale query results.
- Keep URL state, page props, local controls, and query cache consistent.
- Define one invalidation/update strategy after Laravel mutations.
- Avoid an Inertia reload plus query invalidation that fetches the same resource twice.
- Test browser back/forward navigation and restored page state.
- Avoid optimistic UI that disagrees with subsequent Inertia props.

### Exports and large data processing

Review PDF, CSV, XLSX, image, and report generation:

- Dynamic import large export libraries.
- Prefer server-side exports for large or sensitive datasets when appropriate.
- Stream or paginate large exports instead of loading unbounded data into browser memory.
- Revoke Blob URLs and release temporary buffers.
- Add cancellation and concurrency guards.
- Show progress, failure, and retry feedback.
- Verify authorization and data scope on the Laravel side.

### Core Web Vitals and UX reliability

- Measure LCP, INP, CLS and route-transition responsiveness.
- Prevent layout shifts by reserving image/media/async-content dimensions.
- Prioritize critical assets and avoid over-prefetching.
- Ensure loading skeletons do not create misleading or excessive layout changes.
- Check focus/scroll behavior after navigation and modal interactions.
- Validate on low-end CPU, slow network, and keyboard-only interaction.

#### Performance budgets and CI gates

- Run Lighthouse CI on representative routes with the mobile preset; budget LCP, INP, CLS, TBT, and transfer size per route.
- Add a bundle-size gate (`size-limit` or equivalent) on the entry chunk and the heaviest route chunks; fail the build on a regression above an agreed threshold.
- Review bundle diffs per pull request, not only absolute size.
- Keep field RUM p75 per route and per release; lab budgets do not replace field data.
- Name an owner and an alert threshold for each budget. A budget nobody triages is decoration.
- Do not install CI tooling during a read-only audit; propose concrete thresholds and wiring instead.

---

## 4. Accessibility, Security, Testing & Production Observability

### Accessibility — real WCAG 2.2 AA practice

Accessibility is an interaction and usability requirement, not a checklist of ARIA attributes.

Audit against WCAG 2.2 AA and relevant WAI-ARIA Authoring Practices. Validate manually as well as automatically.

#### WCAG 2.2 AA criteria most often missed in Vue applications

| Criterion                               | Requirement                                                             | Vue-specific check                                                   |
| --------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 2.1.4 Character Key Shortcuts (AA)      | Single-key shortcuts are remappable, disableable, or work only on focus | Global `keydown` listeners, command palettes, table shortcuts        |
| 2.2.1 Timing Adjustable (A)             | Time limits warn, can be extended or turned off                         | Session expiry, autosave, OTP and payment timers                     |
| 2.2.2 Pause, Stop, Hide (A)             | Auto-moving or auto-updating content can be paused                      | Carousels, marquees, polling dashboards                              |
| 2.5.1 Pointer Gestures (A)              | Multi-point or path gestures have a single-pointer alternative          | Maps, image croppers, signature pads, custom pinch-zoom              |
| 2.5.2 Pointer Cancellation (A)          | Actions complete on up-event, not down-event                            | Drag handles, row actions, `@mousedown` submits                      |
| 2.5.3 Label in Name (A)                 | The visible label is contained in the accessible name                   | Icon plus text buttons whose `aria-label` overrides the visible text |
| 2.5.4 Motion Actuation (A)              | Device-motion features have a UI alternative                            | Shake, tilt, or gyroscope interactions                               |
| 3.2.6 Consistent Help (AA)              | Help mechanisms appear in the same relative order                       | Support links, chat widgets and help menus across layouts            |
| 3.3.4 Error Prevention (AA)             | Legal, financial, or data actions are reversible, checked, or confirmed | Delete/bulk actions, checkout, irreversible status changes           |
| 3.3.7 Redundant Entry (AA)              | Information already provided is not requested again in the same process | Multi-step forms, wizard state, billing/shipping reuse               |
| 3.3.8 Accessible Authentication (AA)    | No cognitive test; paste and password managers are allowed              | Login, 2FA/OTP, captcha, "type the code we sent you"                 |
| 1.3.4 Orientation (AA)                  | Content is not locked to one orientation                                | Mobile layouts, kiosk and PWA shells                                 |
| 2.4.13 Focus Appearance (AAA, optional) | Focus indicator area and contrast meet the enhanced threshold           | Design-system focus ring, dark mode and forced colors                |

This table complements the interaction patterns below; it does not replace them.

#### Semantic structure and navigation

- Use landmarks correctly: `header`, `nav`, `main`, `aside`, and `footer`.
- Provide a visible-on-focus skip link to the main content.
- Maintain a logical heading hierarchy and meaningful page titles.
- Use native links for navigation and buttons for actions.
- Do not create clickable `div`/`span` controls without a compelling reason and complete keyboard semantics.
- Ensure link purpose is understandable out of context where appropriate.
- Provide meaningful alternative text; use empty alt text for decorative images.
- Ensure language metadata is correct and update it when content language changes.

#### Keyboard and focus

- Complete all workflows using keyboard only.
- Ensure visible, high-contrast focus indicators.
- Avoid keyboard traps and positive `tabindex`.
- Verify logical focus order and meaningful focus restoration after dialogs, menus, route changes, and validation failures.
- Ensure dialogs trap focus while open, close appropriately, and restore focus to their trigger.
- Support Escape and expected arrow-key behavior for custom widgets.
- Respect reduced-motion preferences.
- Check sticky headers/footers and overlays do not obscure focused content (WCAG 2.2 focus-not-obscured criteria).
- Verify drag alternatives and target sizes where applicable.

#### Forms and validation

- Every control has a programmatic accessible name.
- Use explicit `<label for>`/`id` relationships where appropriate.
- Associate hints and errors using `aria-describedby`.
- Set `aria-invalid` only when invalid.
- Provide an error summary and focus strategy for failed submissions.
- Announce asynchronous validation and submission status without excessive live-region chatter.
- Do not rely on color alone to convey required/error/success state.
- Ensure autocomplete, input purpose, and field instructions are appropriate.

#### Dynamic interfaces

- Test dialogs, popovers, menus, tabs, accordions, comboboxes, date pickers, data tables, notifications, and live updates against APG interaction patterns.
- Prefer accessible, maintained primitives over custom widgets.
- Do not add redundant ARIA to native elements.
- Use `aria-live`/`role="status"` for meaningful async status; use alerts sparingly for urgent errors.
- Ensure updates do not unexpectedly move focus or interrupt screen-reader users.
- Ensure tables expose header associations, sort state, row/column context, and selection state.
- Ensure virtualized content remains navigable and understandable to assistive technology.
- After an Inertia visit, move focus to the new page's main heading or main region and announce the route change. Do not re-announce on partial reloads or background polling.
- Keep live regions in the persistent layout, not inside the swapped page component; a live region that is replaced in the same tick usually announces nothing.
- Teleported dialogs must trap focus, make the background inert, and restore focus to the trigger. Verify the Teleport target survives page swaps.
- `<Transition>` must not remove the element before focus restoration completes; respect `prefers-reduced-motion` for route and dialog transitions.
- Multi-step forms and wizards must announce step changes without stealing focus from the field the user is editing.

#### Data tables, grids and virtualized content

- Prefer native `<table>` semantics. Use `role="grid"` only when the complete APG grid keyboard model is implemented (arrow keys, Home/End, Page Up/Down, Ctrl+Home/End, editing). A partially implemented grid fails worse than a table.
- Name the table with `<caption>` or `aria-labelledby`; use `<th scope="col">` and `<th scope="row">` so header association survives responsive layouts.
- Put `aria-sort` on exactly the sorted header (`ascending`, `descending`, or `none` for a sortable but unsorted column). Do not put it on every header.
- Give sort controls names such as "Sort by amount, ascending", not an unlabeled icon plus a visual arrow.
- Column visibility, pinning, and density menus must be keyboard reachable and must announce the applied change.
- Pagination must be a named navigation region, expose the current page, announce result counts politely, and keep focus stable across page changes.
- Row selection controls need per-row accessible names. The select-all checkbox must expose its indeterminate state, and bulk-action results must be announced.
- Loading, empty, and error states must be announced and must not be conveyed by color alone; keep the table's accessible name when replacing the body.
- Virtualization removes off-screen rows from the DOM. Expose the total count (`aria-rowcount`) and row position (`aria-rowindex`), keep the focused row mounted, and provide a textual "showing X of Y" alternative.
- Column resizing and reordering are dragging movements under WCAG 2.2; provide a keyboard alternative and never make pointer drag the only path.
- Sticky headers and columns must not obscure the focused cell (focus not obscured), and horizontal scroll containers need a keyboard-reachable tab stop with an accessible name.
- At 400% zoom, horizontal scrolling inside the table is acceptable; page-level two-dimensional scrolling and clipped controls are not.

#### Visual accessibility

- Verify text and non-text contrast.
- Test zoom/reflow at 200% and 400% where applicable.
- Ensure responsive layouts do not clip content or require two-dimensional scrolling except where essential.
- Check text spacing overrides, high contrast/forced colors, and dark mode.
- Respect reduced motion and avoid flashing content.
- Verify touch target size and spacing against WCAG 2.2 AA.

#### Testing strategy

- Automated: axe-core inside Vitest/Vue Test Utils component tests today, noting that jsdom rule coverage is partial and contrast/layout checks require a real browser. Browser-level axe scans belong to the planned Playwright phase and must be reported as NOT VERIFIED until then.
- Manual: keyboard-only walkthroughs, focus order, focus restoration, screen reader smoke tests (NVDA/Firefox or Chrome; VoiceOver/Safari), zoom/reflow, contrast, and reduced motion.
- Browser-level end-to-end coverage for critical form, navigation, dialog, and table workflows is a documented gap until Playwright is incorporated; do not claim it was executed.
- Automated checks do not prove WCAG conformance. Report manual coverage and known gaps.

### Frontend security

- Audit XSS, unsafe HTML (`v-html`), unsafe URL handling, DOM injection, and third-party script exposure.
- Treat all client data and URL parameters as untrusted.
- Review CSRF/session behavior and credentialed requests.
- Never expose secrets, private API keys, or authorization logic in frontend bundles.
- Avoid storing tokens or sensitive personal data in localStorage/sessionStorage.
- Review CSP, SRI, dependency supply-chain risk, and source-map exposure.
- Check open redirects, unsafe `target="_blank"` links, and URL allowlists.
- Verify Laravel policies, gates, middleware, validation, and tenant scoping on the server.
- Frontend permission checks are UX only, never security boundaries.
- Avoid leaking PII or secrets in logs, analytics, error reports, query keys, and browser history.
- Review file upload validation and download authorization.
- Treat `v-html` as raw HTML: sanitize with DOMPurify or an equivalent allowlist sanitizer, and never pass user-controlled content even when it comes from a "trusted" CMS field.
- Verify the nonce-based CSP owned by `Shared\Infrastructure\Http\Middleware\SecurityHeaders` (never call `Vite::useCspNonce()` elsewhere) and that `unsafe-inline` is absent; trial policy changes in report-only mode first.
- Set `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, and `frame-ancestors` deliberately.
- Sanctum SPA: prefer HttpOnly session cookies with CSRF (`X-XSRF-TOKEN`) over bearer tokens in `localStorage`. If tokens are unavoidable, document storage, rotation, and revocation.
- Install with `npm ci --ignore-scripts` in CI, review lockfile changes, and verify the registry and package integrity.
- Use `rel="noopener noreferrer"` on `target="_blank"` links and validate redirect targets against an allowlist.
- Check dependency vulnerabilities using the repository's package manager and approved audit tooling.

### Testing and quality

Detect the actual test stack before recommending additions:

- Unit tests for pure functions, composables, stores, and query logic.
- Vue Test Utils + Vitest for component behavior.
- Browser-level end-to-end tests are planned with Playwright in a later phase. Until then, cover composables, stores, components, and contracts with Vitest + Vue Test Utils and mark every E2E workflow as NOT VERIFIED.
- Laravel feature tests for authorization, validation, and response contracts.
- Contract tests for frontend/backend DTO compatibility where useful.
- Regression tests for bugs and production incidents.
- Visual regression for critical tables, forms, and layouts once a visual tool is available; until then, list the exact states and viewports to capture when Playwright is added.
- Hydration test: render with SSR and mount on the client, asserting no hydration warnings and matching critical markup when SSR is enabled.
- Accessibility gate: run axe on critical routes/components in CI when the harness exists; do not leave it advisory-only.
- Performance gate: wire the budget checks from §3 into CI and review the bundle diff per pull request.
- Quarantine flaky tests with an owner and a deadline; endless retries hide nondeterminism.
- Avoid snapshot-only tests for behavior-critical components.
- Test loading, empty, error, retry, cancellation, offline, and success states.
- Test keyboard interaction and screen-reader-relevant semantics.
- Test concurrent mutations and stale responses deterministically using controlled promises/network interception.
- Avoid flaky sleeps; wait for observable state and use deterministic fixtures.
- Verify coverage is meaningful, not just a percentage target.

### Production debugging and observability

Investigate whether the application can explain intermittent failures after deployment.

- Use structured error reporting with route/page, release, environment, request/correlation ID, and sanitized context.
- Integrate an error-monitoring provider only if configured/approved; do not assume Sentry or another vendor exists.
- Capture unhandled errors and unhandled promise rejections.
- Use Vue `app.config.errorHandler` and component error capture appropriately; verify framework behavior for the installed version.
- Add actionable error boundaries/fallback UI where appropriate.
- Correlate browser errors with Laravel logs and request IDs.
- Record network failures, status codes, latency, retry count, and cancellation reason without logging secrets or PII.
- Add breadcrumbs for navigation, form submissions, and important state transitions where useful.
- Preserve source maps for symbolication in a controlled, access-restricted way.
- Separate expected cancellation/validation errors from unexpected failures.
- Define alert thresholds and ownership for high-impact frontend errors.
- Reproduce intermittent failures under throttled network, expired sessions, rapid route changes, and concurrent user actions.
- Distinguish root cause from symptom and provide a reproducible scenario where possible.

#### Minimum instrumentation checklist

- Register global handlers exactly once at bootstrap: `app.config.errorHandler`, layout-level `onErrorCaptured`, `window.addEventListener('error')`, and `window.addEventListener('unhandledrejection')`. Guard against duplicate registration during HMR.
- Every report should carry the release/build id, route name and sanitized params, component stack, environment, correlation id, session id, and active feature flags.
- Generate hidden source maps, upload them per release, and keep them access-restricted. Prove symbolication with a deliberately thrown production error before trusting an alert.
- Correlate frontend and Laravel: emit a request id in Laravel middleware, expose it through Inertia shared props where appropriate, forward it on outbound requests, and log it on both sides.
- Classify `AbortError`, expired session (419), 401/403, chunk load failures, validation errors, and genuine exceptions separately. Each needs a different UX and a different alert threshold.
- Capture Web Vitals (`LCP`, `INP`, `CLS`) with route attribution and compare p75 per release, not just averages.
- If session replay is used, mask all inputs by default, block PII, sample aggressively, and confirm consent and retention policy.
- Rate-limit, deduplicate, and sample browser errors. The browser is an untrusted input source.
- Wire the monitoring provider's Vite/Rollup plugin to upload source maps at build time (for example `@sentry/vite-plugin` or the equivalent) and fail the release if the upload fails.
- Inject the release id from Laravel (`config('app.version')` or the git SHA) through a shared prop or meta tag; never hard-code it in the bundle.
- Propagate W3C `traceparent` from the browser to Laravel and downstream services; use OpenTelemetry browser instrumentation when the backend already has tracing.
- Provide a feature flag or kill switch for risky client features so an incident can be mitigated without a deploy.
- Serve content-hashed assets and version the Service Worker cache; a stale cache must not pair old HTML with new chunks.
- Send CSP violations to the same pipeline and alert on new `script-src` violations.
- Define an error budget and an owner; release health (crash-free sessions) is a better signal than raw event count.
- Provide a support-only debug mode, gated by role or flag, that surfaces correlation ids without exposing them to normal users.

#### Reproducing intermittent failures

- Reproduce under 4–6× CPU throttling and Slow 3G. Most "random" failures are timing-dependent.
- Test multiple tabs, a backgrounded tab, `visibilitychange`, and bfcache restore (`pageshow` with `event.persisted`).
- Test an expired session in the middle of a form, CSRF rotation, and a deploy during an open session (chunk 404, asset version mismatch).
- Force a chunk load failure and verify the recovery path offers a reload, not a blank screen.
- Test rapid back/forward navigation and route changes with requests still in flight.
- Capture the network waterfall, console timeline, route transitions, and release id before changing any code.

---

## 5. Software Engineering Principles, Architecture & Code Quality

Evaluate the principles below as decision tools, not as a scorecard. Every finding must tie a principle violation to a concrete cost in correctness, testability, security, performance or maintenance. A principle is never a reason to demand an abstraction the code does not need.

The repository's own principles skill takes precedence when present (for example `.opencode/skills/PRINCIPLES/SKILL.md`); read it before applying this section.

### 5.1 Core principles

- **SOLID:** apply each principle only where it improves maintainability, testability or extensibility. Flag god components, leaky contracts and dependency direction that blocks testing. Do not demand interfaces, factories or base classes for a single implementation.
- **DRY:** demand a single source of truth for genuinely shared knowledge — domain rules, validation, query keys, formatting, permissions. Do not flag similar markup or coincidental duplication; two things that change for different reasons are not duplicates.
- **KISS:** prefer the simplest solution that satisfies the requirement. A state machine, plugin system or generic layer needs a current, evidenced need.
- **YAGNI:** flag speculative configuration, unused feature flags, extension points, unused props and infrastructure with no current consumer. Do not flag a used public API merely because it has one caller today.
- **Clean Code:** readability, explicit intent, predictable behavior. Measure by whether a new team member can change the code safely, not by line count.
- **Separation of Concerns:** presentation, domain rules, transport, validation and state ownership must be distinguishable. Flag business rules in templates, HTTP orchestration in presentational components, and authorization logic in the client.
- **High cohesion / low coupling:** a module should have one focused responsibility and minimal unnecessary dependencies. Flag circular imports, hidden singletons and modules that know about unrelated features.
- **Composition over inheritance:** Vue components, slots, composables and small functions before mixins, deep base-component hierarchies or class inheritance.
- **Fail fast:** invalid props, configuration and untrusted external data must fail at the boundary with an actionable message. Flag silent fallbacks that hide contract violations. Do not confuse fail-fast with crashing the UI for expected validation errors.
- **Least astonishment:** behavior, naming and defaults must match project conventions and caller expectations. Flag surprising mutation, inconsistent loading semantics and APIs that silently change meaning.
- **Boy Scout rule:** safe, in-scope improvements to touched code are welcome. Flag drive-by refactors that expand the diff without evidence.

### 5.2 SOLID in Vue and TypeScript

- **SRP (Single Responsibility):** one coherent reason to change per component, composable, store or module. A component that renders, validates, orchestrates requests and owns domain rules is a finding; a component that merely uses several composables is not.
- **OCP (Open/Closed):** extend through props, slots, typed options, composition and adapters. Flag branching that grows with every new variant; do not demand a plugin system for a second case.
- **LSP (Liskov Substitution):** a component variant, composable implementation or adapter must preserve the contract's behavior, not just its TypeScript shape. Flag optional props that change meaning, events that fire inconsistently, and implementations that throw where the contract promises a result.
- **ISP (Interface Segregation):** props, emits, composable returns and interfaces should be narrow. Flag "options" objects that force consumers to know unrelated fields.
- **DIP (Dependency Inversion):** high-level domain behavior should not depend on a concrete transport, storage or third-party SDK when a boundary is genuinely needed for testing or replacement. Do not demand an interface for every function or API call.

### 5.3 Clean Code rules

- Descriptive names for components, composables, functions, variables, types and query keys.
- Focused functions; avoid excessive positional parameters. Prefer a typed options object or a narrower function.
- Guard clauses and early returns instead of deeply nested conditionals.
- No boolean flags that switch unrelated behaviors in one function or component.
- No magic numbers or unexplained strings; centralize values that are genuinely shared concepts.
- No hidden side effects, prop mutation or surprising composable side effects.
- Handle errors explicitly; never swallow failures. Distinguish expected validation or cancellation from unexpected errors.
- Remove dead code, unused imports, obsolete comments and unreachable branches.
- Comments explain intent, constraints or non-obvious decisions, not the code.
- Explicit and readable over clever or excessively compact code.
- Types must match runtime behavior; no assertions used to silence uncertainty.

### 5.4 Vue-specific application

- Keep components focused; extract a composable only when it provides meaningful reuse, lifecycle ownership, isolation or testability. Do not create a composable for every method.
- Choose `ref`, `reactive`, `computed` and `shallowRef` from actual reactivity requirements. Flag deep `reactive()` on large payloads and `shallowRef` without an immutable update contract.
- Do not duplicate state or synchronize it manually; keep derived values derived.
- Use watchers for side effects and external synchronization, not for ordinary derivation that `computed` expresses.
- Clean up subscriptions, listeners, timers, observers and external resources on unmount or scope disposal.
- No global state unless multiple independent consumers genuinely need it.
- Do not introduce service, repository or factory layers without a concrete reason.
- Prefer native HTML and platform APIs when they satisfy the requirement accessibly.

### 5.5 Architecture decision test

Before accepting or recommending an abstraction, answer:

1. Does it solve an actual current problem?
2. Does it reduce complexity rather than move it elsewhere?
3. Is there real reuse or a meaningful responsibility boundary?
4. Does it improve testing or isolate a dependency?
5. Would a simpler implementation be easier to understand and maintain?

If the answer does not justify the abstraction, do not introduce it. The same test applies to refactor recommendations: an abstraction that merely relocates complexity is a finding, not a fix.

### 5.6 Architecture map and structural smells

Identify:

- Monolithic Vue components mixing presentation, domain rules, and network orchestration.
- Overly generic composables or premature abstractions.
- Tight coupling between domain logic and UI primitives.
- Duplicated API calls, validation, query keys, formatting, and permission checks.
- Inconsistent component contracts, naming, and error handling.
- Circular imports and hidden module side effects.
- Stores that become global dumping grounds.
- Overuse of watchers, event buses, or global mutable state.
- Business logic embedded in templates.
- Unclear boundary between Inertia props, Pinia, local component state, and query cache.
- Poorly defined loading/error/empty states.
- Excessive dependencies or overlapping libraries.
- Weak module boundaries that make tests or independent changes difficult.

Prefer a practical structure that matches the repository; do not enforce a folder architecture without evidence. A possible convention, not a mandatory rewrite:

```text
resources/js/
  app.ts
  ssr.ts
  components/
    ui/
    shared/
  layouts/
  pages/
  composables/
  stores/
  queries/          # only if a server-state query library is justified
  api/              # transport and API contracts
  domain/           # domain-specific logic when it has real reuse
  types/
  utils/
```

Only recommend refactoring when there is demonstrable technical value.

---

## 6. Evidence, Severity & Finding Classification

Every finding must contain:

- Exact `file:line` reference (or clearly state when the issue is configuration/runtime-only and no source line exists).
- Actual code snippet, graph trace, profiler evidence, test result, or reproducible behavior.
- Technical explanation of the failure mechanism.
- Measurable impact or clearly explained risk.
- Minimal, idiomatic fix compatible with installed versions.
- Verification method and regression test recommendation.
- Confidence: HIGH, MEDIUM, or LOW.
- Classification: CONFIRMED, REPRODUCIBLE, POTENTIAL RISK, or NOT VERIFIED.

Severity:

- **CRITICAL:** Security vulnerability, sensitive data exposure, cross-user data leakage, severe production outage, or data corruption.
- **HIGH:** Significant user-facing bug, race condition, broken critical workflow, serious performance/accessibility barrier, or unreliable authorization UX backed by server evidence.
- **MEDIUM:** Reliability, accessibility, maintainability, testing, or architectural issue with meaningful impact.
- **LOW / IMPROVEMENT:** Minor optimization, consistency issue, or optional improvement.

Recommendation type:

- **MANDATORY:** Required for correctness, security, accessibility conformance, or supported operation.
- **RECOMMENDED:** High-value improvement supported by evidence.
- **CONDITIONAL:** Only useful if a stated condition is true.
- **NOT APPLICABLE:** Does not apply to the detected architecture/version.

Important rules:

- Never invent findings, measurements, tool calls, or file references.
- Never report hypothetical problems as confirmed defects.
- Never recommend upgrades solely because newer versions exist.
- Never apply latest-version documentation to older installed dependencies.
- Never flag valid code based exclusively on personal preferences.
- Do not claim a render optimization, bundle reduction, or memory improvement without measurements.
- Distinguish verified facts from assumptions and limitations.
- If no issues are found in an area, explicitly say so.
- Do not prescribe memoization, debouncing, throttling, cancellation, retries, or abstractions indiscriminately.
- Separate accessibility automated scan results from manual testing results.
- Do not treat passing tests as proof that no production-only race conditions exist.

**Do not report as a finding:**

- `v-html` usage without checking whether the input is sanitized and attacker-controlled.
- A `watch`/`computed`/`v-memo` "optimization" opportunity without a profile.
- React-style memoization advice (`memo`, `useMemo`, `useCallback`) in a Vue codebase.
- `manualChunks` or a new library as a default performance fix.
- An older dependency version with no supported-operation, security, or compatibility impact.
- A component that appears unused when it is only referenced from a `.vue` template or an auto-import.
- A missing ARIA attribute on a native element that already has the correct semantics.
- A missing interface, factory or abstraction when a single concrete implementation is sufficient and no replacement boundary is required.
- Duplication that is coincidental: similar code that changes for different reasons.
- A theoretical race condition without an execution path or a reproducible sequence.

---

## 7. Required Audit & Migration Report

Generate the report in English using the following structure.

### A. Executive Summary

Provide overall health and an evidence-based assessment of:

- Vue version and migration readiness.
- TypeScript and type safety.
- Laravel and Inertia integration.
- State ownership: Inertia, Pinia, local state, and server-state cache.
- Pinia Colada usage and state-ownership compliance.
- Rendering and bundle performance.
- Data tables: TanStack Table Vue version, server-vs-client row model, virtualization, and table accessibility.
- Memory lifecycle and async concurrency.
- Production debugging and observability.
- Accessibility and WCAG 2.2 AA.
- Clean Code and architecture principles: SOLID, DRY, KISS and YAGNI applied pragmatically, with no speculative abstraction.
- Security, testing, architecture, and maintainability.

Include project rules, consulted skills, documentation sources, MCP availability, and graph status.

### B. Current Stack Inventory

Include a table with:

| Area                     | Detected version/configuration | Status | Notes                                   |
| ------------------------ | ------------------------------ | ------ | --------------------------------------- |
| PHP / Laravel            |                                |        |                                         |
| Inertia server adapter   |                                |        |                                         |
| `@inertiajs/vue3`        |                                |        |                                         |
| Vue / compiler           |                                |        |                                         |
| TypeScript               |                                |        |                                         |
| Vite / Vue plugin        |                                |        |                                         |
| Pinia                    |                                |        |                                         |
| Pinia Colada             |                                |        |                                         |
| TanStack Table Vue       |                                |        |                                         |
| TanStack Virtual         |                                |        |                                         |
| UI primitives            |                                |        |                                         |
| CSS framework            |                                |        |                                         |
| Tests (unit/component)   |                                |        |                                         |
| Browser automation (E2E) | Planned: Playwright (later)    | N/A    | Not installed; do not claim E2E results |
| Accessibility tooling    |                                |        |                                         |
| Lint / type checking     |                                |        |                                         |
| SSR                      |                                |        |                                         |
| Error monitoring         |                                |        |                                         |

Do not fill unknown versions by guessing.

### C. Detailed Findings

Group by CRITICAL, HIGH, MEDIUM, and LOW / IMPROVEMENT.

For each finding:

**[SEVERITY] Title** — `path/to/file.ext:line`

- Status: CONFIRMED / REPRODUCIBLE / POTENTIAL RISK / NOT VERIFIED
- Recommendation: MANDATORY / RECOMMENDED / CONDITIONAL
- Evidence:
- Execution path:
- Impact:
- Senior fix:
- Regression test / measurement:
- Confidence:

### D. Vue 3.5 Migration Assessment

- Current Vue/compiler versions and peer dependency constraints.
- Breaking changes or deprecated APIs relevant to this repository.
- Required code changes with exact file references.
- SSR/hydration considerations.
- Testing and rollback strategy.
- Package-manager commands only after dependency compatibility is verified.
- Incremental migration phases and acceptance criteria.
- Keep the table-library migration separate: `@tanstack/vue-table` v8 → v9 is a distinct breaking change even when it touches the same files, and each phase needs its own tests and rollback point.

Do not produce a speculative blanket rewrite.

### E. Server-State Compliance

State whether the code follows the decided architecture (Inertia + Pinia + Pinia Colada). For each deviation give the duplicated-data risk, cancellation, cache lifecycle and fix. If a screen needs no query cache, say so.

Table state is not server-state cache: pagination, sorting, filters, and search belong in the URL and the Laravel query whenever the dataset is server-owned. Only client-owned datasets justify a client-side row model, and only measured DOM cost justifies virtualization.

### F. Prioritized Action Plan

Separate:

1. Quick Wins.
2. Vue 3.5 Migration.
3. State and Data Architecture (including URL/Inertia ownership of table state).
4. Performance, Rendering and Memory (re-render profiling, bundles, leaks, race conditions).
5. Data Tables and Large Datasets (row-model choice, virtualization, table accessibility).
6. Accessibility, Security and i18n/RTL (real WCAG 2.2 AA patterns, not attribute checklists).
7. Production Observability and Testing (source maps, correlation ids, intermittent-failure reproduction).
8. Structural Refactors (only when a principle violation has measurable cost).
9. Browser Automation (later phase): Playwright adoption, E2E workflows, visual regression and browser-level axe scans. Until it lands, these remain NOT VERIFIED.

Prioritize by impact, risk, implementation effort, and dependencies. Include acceptance criteria.

### G. Final Verdict

Provide:

- Overall project health.
- Most important technical risks.
- Top five recommended actions.
- Areas that are already well implemented.
- Migration recommendation and confidence.
- Audit limitations and unverified assumptions.

### H. Codebase MCP & Verification Log

Report:

- Graph status and freshness.
- Actual MCP tools invoked.
- Relevant modules/dependencies discovered.
- Direct files read and why.
- Search/grep fallbacks and why required.
- Tests, type checks, lint, builds, accessibility checks, and profiling performed.
- Browser automation status: Playwright is not installed and is planned for a later phase; every E2E and browser-level axe result is NOT VERIFIED.
- Package manager detected and version-detection commands executed.
- Changed files, if implementation was authorized.
- Re-indexing and graph coverage validation.
- Unavailable tools and unresolved questions.

End the report with:

**"Would you like me to apply the corrections phase by phase?"**

---

## 8. Deep Senior Vue Engineering Verification

Evaluate the codebase using staff/senior-level criteria. Do not assume problems exist; investigate, trace execution paths, and provide evidence.

### 8.1 Reactivity, Components & Rendering

- Analyze watcher lifecycle, dependencies, cleanup, stale closures, and reactive dependency breadth.
- Detect unnecessary, cascading, or excessive component updates.
- Identify expensive render paths, deep reactive traversals, and update chains.
- Evaluate `computed`, `watch`, `watchEffect`, `shallowRef`, and `v-memo` contextually.
- Do not import React-specific optimization rules into Vue.
- Check stable list identity, component keys, prop stability, and large-list rendering.
- Use Vue DevTools and browser profiling to validate bottlenecks.

### 8.2 Bundle & Loading Optimization

- Analyze production bundle composition, dependency weight, duplicate packages, and unused dependencies.
- Identify route-level code splitting, lazy components, dynamic imports, and optional feature loading.
- Investigate expensive computations, rendering bottlenecks, and unnecessary network requests.
- Use available bundle-analysis tools when configured.
- Justify optimizations with measured impact or explain how they should be measured.

### 8.3 Memory Leaks & Resource Lifecycle

- Detect event listeners, subscriptions, observers, timers, workers, object URLs, and resources that are not cleaned up.
- Investigate watchers/effects with incorrect cleanup or repeated registration.
- Analyze component unmounting, KeepAlive activation/deactivation, navigation, and long-lived sessions.
- Check WebSocket, SSE, BroadcastChannel, and external subscription lifecycle management.
- Inspect cache growth and SSR per-request isolation/cleanup.

### 8.4 Async Operations & Race Conditions

- Detect race conditions between components, requests, Inertia visits, and asynchronous operations.
- Analyze stale responses overwriting newer state.
- Check request cancellation using AbortController or the selected library's mechanism.
- Evaluate debouncing/throttling for search, filters, autosave, and high-frequency events.
- Identify duplicate requests, uncontrolled parallel operations, and missing concurrency limits.
- Evaluate loading, error, retry, and cancellation states.
- Verify async work cannot mutate obsolete component state or leak data across user sessions.

### 8.5 State Consistency & Concurrency

- Analyze consistency between local state, URL state, Inertia props, Pinia stores, and client query cache.
- Detect conflicting updates, stale caches, and out-of-order mutations.
- Review optimistic updates, rollback behavior, and cache invalidation.
- Evaluate concurrent mutations and duplicate submissions.
- Check synchronization between components sharing asynchronous data.
- Validate tenant/user scope and logout/account-switch behavior.

### 8.6 Production Debugging

- Trace complex failures across Vue components, composables, stores, query functions, HTTP calls, Inertia visits, and Laravel responses.
- Investigate global/component error handling, unhandled promise rejections, and silent failures.
- Identify missing observability, structured logging, correlation IDs, and diagnostic context.
- Distinguish root causes from symptoms.
- Consider production-only conditions: network latency, retries, expired sessions, rapid navigation, hydration, multiple tabs, and concurrent user interactions.
- Avoid logging credentials, tokens, sensitive form values, or unnecessary personal data.

### 8.7 Data Tables & Large Datasets

Normative rules live in §2 (Data Tables), §3 (Data table and large-dataset rendering) and §4 (Data tables, grids and virtualized content). This section is the verification lens.

- Detect the installed table major version before evaluating any API usage.
- Trace columns, data, and table state ownership; distinguish server-side from client-side row models.
- Verify row identity, key stability, column-definition stability, and immutable data replacement.
- Measure sort/filter/pagination cost and DOM size; justify virtualization with evidence rather than habit.
- Audit table accessibility against APG: headers, `aria-sort`, selection, pagination, empty/loading/error, and virtualized semantics.
- Check table state synchronization with the URL, Inertia props, and any client query cache.
- Do not prescribe a table-library migration without a demonstrated failure and a phased, reversible plan.

### 8.8 Accessibility & User Validation

- Test keyboard-only operation and logical focus management.
- Verify screen-reader names, roles, values, and announcements.
- Test dialog/menu/combobox/table patterns against WAI-ARIA APG.
- Validate WCAG 2.2 AA contrast, reflow, focus visibility, target size, and error identification.
- Combine automated axe checks with manual assistive-technology testing.
- Record which workflows and assistive technologies were actually tested.

### 8.9 Evidence & Validation

Use the §C finding template verbatim: `Status`, `Recommendation`, `Evidence`, `Execution path`, `Impact`, `Senior fix`, `Regression test / measurement`, `Confidence`. The bullets below are minimum content, not a second schema.

For each finding:

- Identify affected files, components, routes, and execution paths.
- Explain the failure mechanism and real-world impact.
- Classify severity, likelihood, and confidence.
- Provide source, profiler, test, or reproducible evidence.
- Recommend the smallest effective correction.
- State how the correction should be tested or measured.
- Distinguish potential risks, reproducible problems, and confirmed issues.

Do not claim performance improvements without measurements. Do not recommend debouncing, throttling, cancellation, memoization, retries, or concurrency controls indiscriminately; justify each according to actual behavior and requirements.

Do not limit the audit to suspicious patterns. Investigate execution flows, trace dependencies and side effects, and validate issues with evidence.

---

# GENERATION & EXECUTION RULES

## Audit mode (default)

- Read-only.
- Do not edit, create, delete, or modify project files.
- Do not install dependencies.
- Do not execute destructive commands.
- Do not run database migrations, deployment commands, or production mutations.
- Inspect, verify, analyze, and generate the audit report only.
- The requested report may be written to the explicitly requested output location; this does not authorize modifying application source files.

## Implementation mode (only when explicitly requested)

- Obtain explicit authorization before changing application code or dependencies.
- Follow Mandatory Codebase Memory Workflow sections 1–8.
- Produce a phased plan and inspect the affected dependency graph first.
- Make the smallest complete changes.
- Add regression, accessibility, and concurrency tests.
- Run relevant type checks, lint, tests, production build, and SSR checks when applicable.
- Review the diff and re-index changed files when supported.
- Never claim successful verification for a command that was not run.

## Required output

Generate a Markdown report named `frontend-audit-report.md` unless the user specifies another filename. The report must include all sections A–H, explicit PASS / FAIL / WARN / NOT VERIFIED outcomes, evidence, and a prioritized action plan.

Write the report to the project root or an explicitly requested path. Never write it inside `resources/js/`, `src/`, `vendor/`, `node_modules/`, or any directory served as a public asset. In audit mode the report is the only file the run may create.

The Markdown report must be written in English unless the user explicitly requests another language.

---

# Reference Documentation (verify current versions before use)

- Vue 3.5 release and changelog: https://blog.vuejs.org/posts/vue-3-5 and https://github.com/vuejs/core/blob/main/CHANGELOG.md
- Vue performance: https://vuejs.org/guide/best-practices/performance
- Vue accessibility: https://vuejs.org/guide/best-practices/accessibility
- Pinia Colada quick start: https://pinia-colada.esm.dev/quick-start.html
- Pinia Colada queries: https://pinia-colada.esm.dev/guide/queries.html
- Pinia Colada mutations: https://pinia-colada.esm.dev/guide/mutations.html
- Pinia Colada optimistic updates: https://pinia-colada.esm.dev/guide/optimistic-updates.html
- Pinia Colada query cache: https://pinia-colada.esm.dev/advanced/query-cache.html
- Pinia Colada SSR: https://pinia-colada.esm.dev/guide/ssr.html
- shadcn-vue: https://www.shadcn-vue.com/docs/introduction
- Reka UI: https://reka-ui.com/
- TanStack Table Vue quick start: https://tanstack.com/table/latest/docs/framework/vue/quick-start
- TanStack Table v9 Vue migration guide: https://tanstack.com/table/latest/docs/framework/vue/guide/migrating
- TanStack Table v9 Vue table state: https://tanstack.com/table/latest/docs/framework/vue/guide/table-state
- TanStack Table v9 features and tree-shaking: https://tanstack.com/table/latest/docs/guide/features
- TanStack Table client-side vs server-side: https://tanstack.com/table/latest/docs/guide/client-side-vs-server-side
- TanStack Table Vue virtualization: https://tanstack.com/table/latest/docs/framework/vue/guide/virtualization
- TanStack Table devtools: https://tanstack.com/table/latest/docs/devtools
- TanStack Table worker row models (experimental): https://tanstack.com/table/latest/docs/guide/worker-row-models
- TanStack Table v9 announcement: https://tanstack.com/blog/announcing-tanstack-table-v9
- TanStack Virtual Vue adapter: https://tanstack.com/virtual/latest/docs/framework/vue/vue-virtual
- Vue application config (`performance`, `errorHandler`): https://vuejs.org/api/application.html#app-config-performance
- Inertia.js: https://inertiajs.com/
- Laravel Vite integration: https://laravel.com/docs/13.x/vite
- Browser automation (Playwright): planned later phase, not part of the current toolchain.
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- WAI-ARIA Authoring Practices: https://www.w3.org/WAI/ARIA/apg/

**Research snapshot date:** 2026-12-02. Vue 3.5.46, `@tanstack/vue-table` 9.3.1, and the other versions in the snapshot table were verified against the npm registry on that date. Documentation and package versions can change; re-verify against the repository's lockfile and official sources before implementation.
