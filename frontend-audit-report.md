# Frontend audit — Customers and Properties

Date: 2026-12-17 · Audited commit: `5750420` · The audit itself was read-only.

## Status: corrections applied (2026-12-17)

All 11 findings were corrected after the audit. The sections below describe the code **as audited**.
Nothing is committed.

| Finding | What changed                                                                                   |
| ------- | ---------------------------------------------------------------------------------------------- |
| M1      | Both lists send the viewer's zone with a date range (`Modules/Customers/viewerZone.ts`)        |
| M2      | Tests for record delete, refusal, interruption, bulk delete and restore, signer remove/promote |
| L1      | `reset()` keeps sort and page size; applies to every list using `useCrudTable`                 |
| L2      | The Name column sorts by `last_name`                                                           |
| L3      | After a web save, a user without view permission goes back to the form; permissions unchanged  |
| L4      | `canViewProperties`, `canOpenCustomer`, `canCreateCustomer` come from the server               |
| L5      | City column hidden on phones                                                                   |
| L6      | Row checkboxes are named "Select …" in every list                                              |
| L7      | `inheritAttrs: false` added                                                                    |
| L8      | The lazy phone field shows `ChunkLoadError` if it cannot load                                  |
| L9      | Customers and Properties opt into `keepSelectionForSameRows`; a refusal names up to three      |

**Differences from the proposals below**

- L9 is opt-in: the Users list relies on the selection clearing after its status and role changes.
- L3 redirects by capability. Cancel and back links still need view permission for such users.

**Gate** (run as separate steps): format and sync, `composer codegen`, type check, lint, 840 frontend
tests, production build, PHPStan (0 errors), Pint, `composer audit`, doctor, and 3,160 backend tests
(3,152 passed, 8 skipped). The first backend run, alongside the build, exited 1 with no output; the
rerun alone passed, and the cause was not found.

**Still open:** the browser, CSP and screen reader checks of section 4. `Pages/Posts/Index.vue` also
sets `timeZone: 'UTC'` on its date filter and was not examined.

## 1. Summary

**Health: good. No CRITICAL or HIGH findings. 2 MEDIUM, 9 LOW.**

The screens follow the right model. Inertia props own page data, the URL owns table state, Pinia
Colada is used only for the customer picker, and there is no Pinia store that copies props. The most
important defect is that the date filter and the table disagree about which day a record belongs to
(M1).

| Area                   | Result       | Note                                                        |
| ---------------------- | ------------ | ----------------------------------------------------------- |
| Types and contracts    | PASS         | `vue-tsc` clean, generated types, boundary tests pass       |
| State ownership        | PASS         | Inertia, URL, local state, Colada for the picker            |
| Reactivity / rendering | PASS         | By reading; not profiled                                    |
| Memory / lifecycle     | PASS         | By reading; no heap snapshots                               |
| Async races            | PASS         | Re-entry guards, abort signal, debounce (tested)            |
| Tables                 | WARN         | M1, L1, L2                                                  |
| Forms                  | PASS         | `useZodForm` + Inertia `useForm`, 422 mapped to fields      |
| Accessibility          | WARN         | L6; jsdom axe checks pass; no browser or screen reader test |
| Security               | WARN         | No exposure found; L3, L4                                   |
| Performance / bundle   | NOT VERIFIED | Nothing measured, so no performance claim is made           |
| Testing                | WARN         | M2                                                          |
| Architecture           | PASS         | Network I/O stays in module composables                     |

### Requested items that this project should not adopt

| Asked for                        | What is in place                                    | Why keep it                                 |
| -------------------------------- | --------------------------------------------------- | ------------------------------------------- |
| Vue Router, route guards         | Inertia navigation, server middleware, `can*` props | Project rule; a second router duplicates it |
| TanStack Query                   | Pinia Colada, picker only                           | Project rule; one server-state library      |
| Pinia for page data              | No store in these modules                           | Props already own that data                 |
| Client-side exports              | Server-side CSV, XLSX, PDF with filters and audit   | Authorization, row limits, formula escaping |
| Suspense, renderless, directives | Not used                                            | No current need in these screens            |

## 2. Stack inventory

| Package                      | Installed      | Latest on npm (2026-12-17)     |
| ---------------------------- | -------------- | ------------------------------ |
| PHP                          | 8.6.0          | —                              |
| `vue`                        | 3.5.46         | 3.5.47 (3.6 still pre-release) |
| `@inertiajs/vue3`            | 3.11.0         | 3.11.0                         |
| `@tanstack/vue-table`        | 9.3.1          | 9.3.1                          |
| `@pinia/colada` / `pinia`    | 2.0.3 / 4.1.0  | 2.0.3 / not checked            |
| `reka-ui`                    | 2.12.0         | 2.12.0                         |
| `zod`                        | 4.6.7          | 4.6.7                          |
| `typescript` / `vue-tsc`     | 6.0.3 / 3.3.14 | not checked                    |
| `vite`                       | 8.3.8          | 8.4.4                          |
| `vitest` / `@vue/test-utils` | 5.1.2 / 2.6.0  | not checked                    |

`composer.json` pins `inertiajs/inertia-laravel` 3.4.0 and requires `laravel/framework ^13.17`.

## 3. Findings

### MEDIUM

#### M1. The date filter uses UTC days; the table shows local time

- **Where:** `resources/js/Pages/Customers/Index.vue:81-90, 245-250`;
  `resources/js/Pages/Properties/Index.vue:90-98, 272-277`;
  `src/Modules/Customers/Queries/CustomerBuilder.php:112`, `PropertyBuilder.php:103`.
- **Evidence:** the pages set `timeZone: 'UTC'` for presets and never send `timezone`, so the server
  falls back to UTC. Cells use `formatDateTime`, which formats in the viewer's zone.
- **Reproduced:** a record created `2026-12-16T02:00Z` shows as "Dec 15, 2026, 8:00 PM" in Chicago,
  and a `Dec 15 – Dec 15` filter does not match it.
- **Impact:** evening records are missing from the day the user sees, in both the list and the export.
- **Fix:** send the viewer's zone. The server already accepts `filter[timezone]`, and `lib/table.ts`
  already leaves it out of the filter count.

  ```ts
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // filterDefs: timeZone: zone
  const applyFilters = (patch: TableFilters): void =>
    setFilters({
      ...patch,
      ...('created_from' in patch || 'created_to' in patch
        ? { timezone: patch.created_from || patch.created_to ? zone : null }
        : {}),
    });
  ```

  If the office wants UTC days instead, show the columns with `formatUtcDateTime`, as Backups does.

- **Verify:** Vitest: applying a date range puts `filter[timezone]` in the visit and export URLs.
- **Confidence:** HIGH · **CONFIRMED**

#### M2. Delete, bulk and remove-signer flows have no frontend test

- **Where:** `resources/js/Modules/Customers/composables/useRecordActions.ts:49-83`;
  `components/SignersCard.vue:58-110`; `customers.test.ts`.
- **Evidence:** restore, create, edit, add signer and server refusal of a signer are asserted. No test
  asserts a record delete, a bulk delete or restore, removing a signer, or promoting one.
- **Impact:** a wrong URL, a lost double-submit guard or a swallowed refusal on a destructive action
  would pass the suite.
- **Fix:** add cases for confirm → `router.delete`, bulk → `router.post` with uuids, `onError` shown
  in the dialog, `onCancel` showing the interrupted message, and signer remove/promote.
- **Verify:** `npm run test:unit`.
- **Confidence:** HIGH · **CONFIRMED**. Server rules for these flows are covered by the PHP tests.

### LOW

#### L1. "Clear all filters" in the empty state keeps the sort the page was opened with

- **Where:** `resources/js/lib/crud-table.ts:108-109, 244-246`; `lib/table.ts:214-219`; buttons at
  `Customers/Index.vue:258`, `Properties/Index.vue:285`. Shared: 18 page files call `useCrudTable`.
- **Mechanism:** `defaults` come from the server's echo of the **current URL**, not from the server's
  defaults. `reset()` visits the bare endpoint but parses it with those values.
- **Reproduced (parsing step):** opened at `?sort=-email&per_page=50`, the state after reset still
  reads `email desc`, and page 2 requests `per_page=50&sort=-email`. The composable as a whole was
  read, not run.
- **Impact:** the header arrow shows a sort the rows do not have, and the next page reorders them.
  Header clicks cannot trigger this (`enableSortingRemoval: false`).
- **Fix:** let `reset()` clear only search and filters:
  `commit({ search: '', filters: {}, page: 1 }, true)`. Update `crud-table.test.ts:258-266`.
- **Confidence:** HIGH · **CONFIRMED**

#### L2. The default sort of the customer list is invisible

- **Where:** `Customers/Index.vue:62`; `CustomerFilterData::sortable()` puts `last_name` first.
- **Mechanism:** the server orders by `last_name`, but no column maps to it, so no header is marked
  and every `aria-sort` says `none`. Clicking "Name" sorts by first name.
- **Fix:** add `sortKey: 'last_name'` to the Name column.
- **Confidence:** HIGH · **CONFIRMED**

#### L3. A user with create or update but no view permission may get a 403 after saving

- **Where:** `Http/Controllers/CustomerController.php:108, 115`; `PropertyController.php:110, 117`.
- **Mechanism:** web writes redirect to `show`, which needs `VIEW_*`, while the write routes do not.
  The API routes require both. Back links also need `VIEW_ANY_*`.
- **Impact:** the record is saved but the user sees "forbidden" and may submit again.
- **Fix:** require view on the web write routes as the API does, or redirect by capability.
- **Confidence:** MEDIUM · **POTENTIAL RISK** (depends on how roles are configured)

#### L4. Capabilities are read from permission strings in some places

- **Where:** `Customers/Show.vue:32, 39`; `Properties/Show.vue:28, 34`;
  `CustomerPickerDialog.vue:55-56`.
- **Mechanism:** literals such as `'VIEW_PROPERTY'` are not type checked, so a typo hides UI silently.
  The local `usePage<{ authPermissions?: string[] }>` also repeats the type in `inertia.d.ts`.
- **Fix:** pass `canViewProperties`, `canOpenCustomer` and `canCreateCustomer` as props, like the other
  `can*` flags (OWASP baseline §13: one source for permissions).
- **Confidence:** HIGH · **CONFIRMED**. The server still enforces access.

#### L5. The property list shows the city twice on a phone

- **Where:** `Properties/Index.vue:62` (City has no `hideBelow`) and `:252` (`cityLine` with
  `sm:hidden`).
- **Fix:** add `hideBelow: 'sm'` to the City column.
- **Confidence:** HIGH · **CONFIRMED** in code, not seen in a browser

#### L6. Row checkboxes are named by the record only

- **Where:** `resources/js/Components/DataTable/DataTableKit.vue:704`.
- **Mechanism:** the accessible name is "John Smith" or an address, without saying it selects the row.
- **Fix:** ``:aria-label="selectionLabel ? `Select ${selectionLabel(row.original)}` : 'Select row'"``.
  Shared by every list.
- **Confidence:** HIGH · **CONFIRMED**

#### L7. `Customers/Create.vue` is missing `inheritAttrs: false`

- **Where:** `resources/js/Pages/Customers/Create.vue:7`.
- **Mechanism:** the page has several root nodes and receives shared props, so Vue should warn about
  attributes it cannot inherit. The other seven pages set the flag.
- **Fix:** `defineOptions({ layout: AppLayout, inheritAttrs: false })`.
- **Confidence:** MEDIUM · **POTENTIAL RISK** (warning not observed)

#### L8. The lazy phone field has no error state

- **Where:** `CustomerForm.vue:23-27`; `CustomerPickerDialog.vue:28-32`.
- **Mechanism:** if the chunk fails to load (for example after a deploy), the field is simply absent.
  A global `vite:preloadError` handler exists, but nothing appears where the field should be.
- **Fix:** `errorComponent: ChunkLoadError`, as `Dashboard.vue` and `PostForm.vue` do.
- **Confidence:** MEDIUM · **POTENTIAL RISK**

#### L9. A refused bulk delete loses the selection and does not say which records block it

- **Where:** `DataTableKit.vue:200-204`; `Actions/DeleteCustomersAction.php` (message).
- **Mechanism:** the redirect with errors brings a new `data` array, which clears the selection. The
  message gives a count of properties, not names.
- **Fix:** clear the selection only when the row ids change; name the blocking customers.
- **Confidence:** MEDIUM · **POTENTIAL RISK** (not run in a browser)

### Checked and sound

- No `v-html`. `mailto:`, `tel:` and Maps links are encoded; the external link has
  `rel="noopener noreferrer"`.
- Exports are authorized, rate limited, audited, row capped, and escape spreadsheet formulas.
- The query failure reporter keeps only the first two key segments, so search text is not logged. The
  picker cache uses `gcTime: 0`.
- History encryption defaults to on in production (`config/inertia.php`); the deployed value was not
  checked.
- Both forms warn before leaving with unsaved changes. Browser Back is not guarded, a limitation
  already documented in `lib/leave-guard.ts`.

### Notes, not findings

- Search text can be an e-mail or phone and travels in the query string (list and picker), so it can
  reach access logs and browser history. This follows from URL-owned table state.
- Table visits reload every prop. `only: [...]` partial reloads are possible; measure before changing.

## 4. Vue migration assessment

No migration is needed: the two modules are already Vue 3.5 with `<script setup lang="ts">`. What
remains is verification (`docs/VUE-MIGRATION.md`; `CLAUDE.md` says the Customers screens are not yet
checked in a browser).

- **Blockers:** none in code. Browser automation was not used in this audit.
- **Phases:** (1) browser pass on the eight pages at phone and desktop widths, both themes; (2) same
  under the production CSP, with Google Places and Reka popovers; (3) keyboard and screen reader pass,
  including focus after a signer change.
- **Rollback:** nothing to roll back for verification; keep each fix in its own commit.
- **Acceptance:** no console errors or CSP violations; address search fills the form; focus lands
  predictably after dialogs; no duplicated or clipped content at 360 px.

## 5. Action plan

1. **Quick wins:** L2, L5, L6, L7, L1.
2. **Reliability and security:** M1, then M2, then L3.
3. **Structure:** L4, L8, L9.
4. **Optional:** browser and CSP pass (section 4); measure before any performance work.

Run `npm run module:done` after the changes.

## 6. Verification log

**Graph (`codebase-memory-mcp`):** `list_projects`, `index_status`, `get_architecture`,
`search_graph`, `trace_path` (×2), `check_index_coverage` (27 paths). `get_code_snippet` was not used;
source was read directly. `trace_path` returned no callers for `useCrudTable` and `useRecordActions`
because calls from `.vue` files are not resolved, so callers were confirmed by search. Every checked
path reported changed file metadata since indexing, so the source on disk is the evidence.
`customers.test.ts` is partially parsed (line 73).

**Read:** the eight pages; the module's components, composables, schemas and helpers; the table, form,
date, HTTP and visit libraries; the table kit and shared fields; `app.ts`, shared props and typings;
the module's routes, controllers, data classes, requests, queries, actions and export code. Project,
frontend and OWASP skill files.

**Commands**

| Command                                             | Result                      |
| --------------------------------------------------- | --------------------------- |
| `npm run types:check`                               | pass                        |
| `npm run lint`                                      | pass                        |
| `prettier --check` (module and its pages)           | pass                        |
| `npm run test:unit`                                 | 115 files, 829 tests passed |
| Frontend architecture tests (2 files)               | 18 passed                   |
| Customers feature tests (4 files, in-memory SQLite) | 195 passed                  |
| `npm audit --omit=dev`                              | 0 vulnerabilities           |
| Reproduction script (session scratchpad)            | M1 and L1 as described      |

**Docs consulted:** Context7 Inertia docs (no separate v3 index; current `v3/` files returned) and Vue
guide on fallthrough attributes; Firecrawl search of inertiajs.com on partial reloads; Tavily search on
Vue 3.6 status, confirmed with `npm view`.

**Not verified:** anything in a real browser, screen reader behaviour, production CSP, Google Places,
bundle size, render performance, memory. Not run: `npm run build`, the full `composer gate`, PHPStan,
`composer audit`, the dev-dependency audit, the Customers concurrency tests.
