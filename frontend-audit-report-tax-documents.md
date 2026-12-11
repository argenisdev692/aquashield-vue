# Frontend audit — TaxDocuments (W-9)

Date: 2026-12-11 · Branch `main` · Scope: `resources/js/Modules/TaxDocuments/`, `resources/js/Pages/TaxPayees/`,
`resources/js/Pages/W9Forms/`, and the backend points that feed them (`src/Modules/TaxDocuments` routes,
controllers, `Data` classes). The audit run itself changed nothing but this file. The existing
`frontend-audit-report.md` (whole app, 2026-12-05) is a different, committed audit and was left untouched.

Question asked: _is the TaxDocuments frontend correctly aligned with the module and with advanced best
practices?_

**Short answer:** yes for structure, contracts and the mechanical rules; no for three things worth fixing.
One of them (F1) is a weakness in the sign panel that was introduced earlier in this same session, and it
weakens the guarantee that the signer reviewed what they sign.

## 0. Fix status (2026-12-11, after the audit)

Applied in phases. Nothing was committed and nothing was checked in a browser.

| Finding | State                      | What changed                                                                                                                                                                                                                            |
| ------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1      | Fixed                      | `W9SignPanel` watches the draft fingerprint and the wording; either change unticks the certification and the form takes what is on screen. A refused password is reset. Two Vitest cases and one for the password replace the old test. |
| F2      | Fixed                      | New `TaxPayeeRefData` (form screens), `TaxPayeeHistoryData` + `W9FormVersionData` (payee screen, selected with `W9Form::VERSION_COLUMNS`). `W9WebTest` asserts another form's address and name are absent from all three screens.       |
| F3      | Fixed                      | Filing a scan opens a confirmation that names the version and what it freezes; nothing is sent before it.                                                                                                                               |
| F4      | Fixed (browser check open) | The number uses `PasswordField` (hidden, kit toggle). Whether a password manager offers to save it was not checked in a browser.                                                                                                        |
| F5      | Fixed                      | `TableCaption` (visually hidden) names the versions table.                                                                                                                                                                              |
| F6      | Fixed                      | `formatIsoDate` on the three screens that printed raw ISO.                                                                                                                                                                              |
| F7      | Fixed                      | The form page receives `today` in the company's zone; the scan date uses it as `max`.                                                                                                                                                   |
| F8      | Fixed                      | `useW9Download` fetches the PDF through `lib/http` `downloadFile` (the pattern the Campaigns module uses). A refusal, or the 503 for a missing official form, is a message on the page.                                                 |
| F9      | Fixed                      | `W9DraftForm`, `W9FormDetails`, `W9SignPanel`, `W9ScanPanel` moved to `Pages/W9Forms/components/`. `PayeeDialog` stays in the module (two pages share it).                                                                              |
| F10     | Part fixed                 | The upload shows progress. Cancelling an upload and linking an individual payee to an account are not built, and are recorded in the module's `ARCHITECTURE.md`.                                                                        |

The audit text below describes the code **before** these fixes.

## 1. Summary

| Area                                 | Verdict                         | Note                                                                                        |
| ------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------- |
| Types and contracts                  | PASS                            | Generated types everywhere, enum labels keyed by generated type, no `any`                   |
| Backend alignment (routes, requests) | PASS                            | Every URL the screens call exists; schemas mirror the form requests field by field          |
| State ownership                      | PASS                            | Inertia props + URL only. No Pinia, no Colada, no network: correct for this module          |
| Reactivity and rendering             | WARN                            | F1: the sign panel re-arms itself instead of asking the signer again                        |
| Memory and lifecycle                 | PASS                            | No timers, listeners or observers owned by the module; the pad is owned by `SignatureField` |
| Async races                          | WARN                            | F1 (retry path). Double-submit and re-entry guards are present everywhere                   |
| Tables                               | PASS / WARN                     | List uses the server-first kit. Versions table is a plain table with no name (F5)           |
| Forms                                | PASS                            | `useZodForm` + kit fields, server errors win, unsaved-changes guard, keyed edit form        |
| Accessibility                        | WARN, NOT VERIFIED IN A BROWSER | Structure is sound (labels, headings, `role="alert"`); F5; axe in jsdom is partial          |
| Security                             | WARN                            | F2 (props carry more PII than screens read), F4 (number typed in clear)                     |
| Performance and bundle               | NOT VERIFIED                    | `public/build` is denied to agents here; no size or timing measured                         |
| Testing and observability            | WARN                            | 26 module tests pass; the refusal-and-retry flow is untested (and F1 is encoded by a test)  |
| Architecture and invariants          | PASS / WARN                     | All 18 boundary tests pass. F9: four components sit at module level for a single page       |

Mechanical checks, run now: `vue-tsc --noEmit` clean · `oxlint` clean · Vitest module suite 26/26 ·
`FrontendBoundariesTest` + `FrontendRouteLinksTest` 18/18. A grep of the scope for `v-html`, `fetch(`,
`XMLHttpRequest`, `any`, `@ts-ignore`, hex colours and raw palette classes found nothing.

## 2. Stack inventory (from `package.json`; installed majors, not ranges)

Vue ^3.5.46 · @inertiajs/vue3 ^3.11.0 · reka-ui ^2.12.0 · pinia ^4.1.0 · @pinia/colada ^2.0.0 ·
@tanstack/vue-table ^9.3.1 · TypeScript ~6.0.3 · vue-tsc ^3.3.14 · zod ^4.6.7 · @vueuse/core ^15.1.0 ·
@lucide/vue ^1.86.0 · Tailwind ^4.3.5 · Vite ^8.3.8 · Vitest ^5.1.2 · @vue/test-utils ^2.6.0 ·
oxlint ^1.95.0 · axe-core ^4.14.1. Playwright is not installed. Backend: Laravel 13.46.0, PHP 8.6.0.

Module files on disk: 5 Vue components, 3 schema files, `labels.ts`, one test file (595 lines), and 4
pages (`TaxPayees/Index|Show`, `W9Forms/Show|Edit`). There is deliberately no `composables/`: the module
does no network I/O of its own (Inertia visits only), which `SKILL-ARCHITECTURE.md` §8 says is correct.

## 3. Findings

### MEDIUM

**F1. The sign panel re-arms itself after a refusal, so a retry signs unseen content.**
Confidence HIGH · Status CONFIRMED (code read; the test at `taxDocuments.test.ts:402` encodes it)

- Evidence: `W9SignPanel.vue:66` runs `setField('draft_fingerprint', fingerprint)` on every submit. The
  form posts with `preserveState: 'errors'`, so after a "the draft changed" refusal the panel instance
  survives: the certification checkbox is still ticked, the signature is still drawn and the password is
  still typed. The page props reload with the edited draft and a new fingerprint, the next click adopts it
  and signs. The wording hash has the opposite problem: `certification_sha256` is read once at
  `W9SignPanel.vue:36`, so after the wording changes the refusal can never clear without a full reload.
- Mechanism: the server check ("the signature carries the fingerprint of the draft on screen") is only as
  strong as the client's promise that the signer saw that draft. The UI renews the promise automatically.
- Impact: the guarantee added for the stale-draft race holds for the first attempt only. A signer who
  clicks Sign again after the refusal, without reading, certifies content they did not review. A changed
  wording is a dead end that looks like a bug.
- Origin: this came from the fix applied earlier in this session. The server side is right; the panel is not.
- Smallest fix: remove the `setField` at submit and add a watcher on `() => [fingerprint, certification.sha256]`
  that writes both new values and sets `certification` to `false` (keep the signature and the password).
  The signer must tick the box again after seeing the new draft. Also `form.reset('current_password')` on
  error, so a wrong password is not left in memory.
- Verify: Vitest: mount, tick, draw, type a password, `setProps({ fingerprint: 'e'.repeat(64) })`, expect the
  checkbox unchecked and submit blocked with "Accept the certification to sign". Replace the test at line 402.

**F2. Pages receive more personal data than they display.**
Confidence HIGH · Status CONFIRMED (code); production history encryption NOT VERIFIED

- Evidence: `W9Forms/Show.vue` and `W9Forms/Edit.vue` read only `payee.uuid` and `payee.display_name`
  (`Show.vue:63,66,68,117`, `Edit.vue:20`), but `W9FormController::props()` (`src/Modules/TaxDocuments/Http/Controllers/W9FormController.php:129`)
  sends the whole `TaxPayeeData`, including `current_form` with name, address and masked number.
  `TaxPayees/Show.vue` receives every version as a full `W9FormData` and renders five fields of each.
- Mechanism: Inertia keeps page props in `history.state`. `config/inertia.php:157` encrypts it only when
  `INERTIA_ENCRYPT_HISTORY` is true, which defaults to production only. `clearHistory()` runs on logout
  (`lib/auth.ts:25`), which covers the signed-out case.
- Impact: in any non-production environment the history of a shared machine holds addresses and the last
  four digits of taxpayer numbers that no screen needed. In production the exposure is the same data in
  the page payload, encrypted at rest in the browser only.
- Smallest fix (backend): a payee reference (`uuid`, `kind`, `display_name`) for the two form pages, and a
  version row shape (`uuid`, `version`, `status`, `signed_by_name`, `signed_on`, `created_at`) for the
  versions table. This continues the list slimming already done for the payee list.
- Verify: an Inertia feature test that the two props do not contain `address` or `masked_tin`; `codegen:check`.

**F3. Filing a signed copy is irreversible and has no confirmation step.**
Confidence HIGH · Status CONFIRMED

- Evidence: `W9ScanPanel.vue:36-52` posts straight from the submit button. On the server, `SignW9Action::fromScan`
  makes the draft the form in force, supersedes the previous signed version and freezes the row.
  `SKILL.md` §10: "Use a Dialog for destructive confirmation". The on-screen path is protected by the
  certification checkbox and the password; the scan path has neither.
- Impact: a wrong file or a wrong date supersedes the signed form in force, and the only repair is a new
  version.
- Smallest fix: a `CrudDialog` that names what will happen ("This replaces version N as the form in force")
  before the post.
- Verify: Vitest: submit shows the dialog and posts nothing until confirmed.

**F4. The taxpayer number is typed in clear.**
Confidence MEDIUM · Status POTENTIAL RISK (judgement, hardening)

- Evidence: `W9DraftForm.vue:360-373` uses `TextField` for the number; the template comment calls it "the
  most sensitive field here". It is correctly never prefilled, `autocomplete="off"`, `spellcheck="false"`,
  and no form state is remembered (no `remember` anywhere in scope).
- Impact: shoulder-surfing, screen sharing and screen recordings show a full SSN or EIN while it is typed.
- Smallest fix: `PasswordField` with its show/hide toggle (`autocomplete="off"`, inputmode kept), so the
  number is hidden by default. Check in a browser that no password manager offers to save it.
- Verify: Vitest: the input is `type="password"` until toggled; browser check for the password manager.

### LOW

**F5. The versions table has no accessible name.** `TaxPayees/Show.vue:114` is a plain `<Table>`. The
`TableCaption` primitive exists in `Components/ui/table` and is unused app-wide. `REFERENCE-review.md` §5
asks for a caption or `aria-labelledby`. Fix: `<TableCaption class="sr-only">` naming the payee. Verify with
the existing axe helper plus a screen reader. Confidence HIGH · CONFIRMED.

**F6. Dates are shown as raw ISO.** `Index.vue:157`, `TaxPayees/Show.vue:140` and `W9FormDetails.vue:91`
print `2026-11-01`. `formatIsoDate` exists (`lib/date.ts:89`) and `formatDateTime` is already used for the
other dates on the same screens. Fix: use `formatIsoDate`. Confidence HIGH · CONFIRMED.

**F7. The scan date limit uses the browser's day, the server uses the company's.** `W9ScanPanel.vue:21,112`
uses `todayLocalIso()`; the request validates `before_or_equal` today in `config('tax-documents.timezone')`
(`America/Chicago`). A user whose local date is ahead can pick a date the server refuses; the 422 shows
under the field, so it is recoverable. Fix: send today's date in the company zone as a prop and use
`todayIso(timezone)` (`lib/date.ts:179`). Confidence HIGH · POTENTIAL RISK (minor).

**F8. Downloads replace the whole app when they fail.** `TaxPayees/Show.vue:69` and `W9Forms/Show.vue:57`
use `window.location.assign(.../pdf)`. This is the repo pattern (DocumentTemplates, EsxFiles), and it
works when the file is served. A 403 after a session expiry, a 429, or the new 503 for a missing form
template (added this session) navigates the tab to a server error page. Fix, optional: open in a new tab,
or move the download into a module composable with `writeFailureHandlers`. Confidence HIGH · POTENTIAL RISK.

**F9. Four of the five module components are used by one page.** `W9DraftForm` (Edit), `W9FormDetails`,
`W9SignPanel`, `W9ScanPanel` (W9Forms/Show) are single-page. `SKILL-ARCHITECTURE.md` §8 reserves
`Modules/{ctx}/components/` for components shared by two or more pages; those belong in
`Pages/W9Forms/components/`. Only `PayeeDialog` (Index and Show) is shared. `labels.ts` at the module root
is not in the documented tree either, though `DocumentTemplates/kinds.ts` is a precedent. No test enforces
either rule; this is a review item and a preference as much as a rule. Confidence HIGH · CONFIRMED.

**F10. Upload progress and an unlinked individual payee.** `W9ScanPanel` accepts up to 10 MB with no
progress indicator (`form.progress` is available); `REFERENCE-review.md` §7 asks for progress and cancel.
`PayeeDialog` never sends `user_uuid`, so an individual payee cannot be linked to an account from the UI
although `StoreTaxPayeeRequest` accepts it. Both are gaps, not defects. Confidence HIGH · CONFIRMED.

## 4. Vue migration assessment

The port is complete and this module has no React leftovers (no `.tsx`, no TanStack Query, no
`vue-router`). Remaining blockers are the ones the project already records in `docs/VUE-MIGRATION.md`,
not new ones: **the screens have not been checked in a browser or under the production CSP.** For this
module that means:

| Phase | What                                                                                          | Acceptance                                                     |
| ----- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1     | Fix F1 before anyone relies on the stale-draft guarantee                                      | New Vitest passes; manual: refuse, then sign needs a new tick  |
| 2     | Browser pass: signature pad (mouse, touch, resize), password field, scan upload, PDF download | Keyboard-only run; no console errors; under the production CSP |
| 3     | F2 and F3, then F4 after the browser check of password managers                               | Feature test on props; dialog test; `codegen:check` green      |
| 4     | F5–F10 as convenient                                                                          | axe clean on the versions table                                |

Rollback: every item is a local change to a component, a schema or a `Data` class. Reverting F2 only needs
the previous `Data` class and a regenerated `generated.d.ts`. No migration is involved.

## 5. Action plan

- **Quick wins:** F5 (caption), F6 (`formatIsoDate`), reset the password on error.
- **Security and reliability:** F1, then F2, F3, F4.
- **Structure:** F9 (move or document), F7.
- **Optional:** F8, F10.

## 6. Verification log

- **Graph (`codebase-memory-mcp`):** `get_architecture` (scope `resources/js/Modules/TaxDocuments`),
  `check_index_coverage` on the three folders (no recorded gaps), `search_graph` on the module,
  `trace_path` on `w9DraftPayload`, `search_code` for network, Colada and table-library imports in scope.
  The graph resolves `.vue` templates poorly: `trace_path` found the test as the only caller of
  `w9DraftPayload` and missed `W9DraftForm.vue:86`. Every `.vue` claim above comes from reading the file.
  The `search_code` negative (no `fetch`, Colada or table-library use) was confirmed by grep: the only
  match is the test importing the `PiniaColada` plugin.
- **Files read:** all 5 components, 3 schema files, `labels.ts`, the 4 pages, `lib/forms.ts` (form
  internals), `lib/date.ts` exports, `SignatureField.vue`, `FormAlert.vue`, `CardTitle.vue`, `config/inertia.php`,
  the module's `Routes/web.php` and controllers, the frontend skills, `REFERENCE-review.md`, `docs/VUE-MIGRATION.md`.
- **Commands and results:** `vue-tsc --noEmit` pass · `oxlint` pass · `vitest run Modules/TaxDocuments`
  26/26 · `php artisan test FrontendBoundariesTest FrontendRouteLinksTest` 18/18.
- **Docs consulted:** none new. Behaviour claims about Inertia (state kept across a failed visit,
  history encryption) come from the installed config and the project's own skills; I did not re-verify
  them against the Inertia v3 docs in this run.
- **Not verified:** any browser behaviour (focus, contrast, zoom, touch, password-manager prompts, CSP
  with Reka overlays), bundle size and load time (`public/build` is denied to agents in this project, and
  no measurement was substituted), history encryption in a real production environment, screen readers,
  and end-to-end flows. Playwright is not installed.
