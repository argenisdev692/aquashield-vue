# Frontend audit — past-date scheduling and duplicated validation messages

Date: 2026-12-06 · Branch `main` @ `9d5df38` (working tree clean at start) · Read-only run: the only file
created is this report. The older `frontend-audit-report.md` (2026-12-05, tracked in git) was left untouched.

**Scope (from the request):**

1. Do the calendars and date forms stop a user from scheduling a day in the past?
2. Why does the same validation message print twice (or three times) in the CRUD forms?

**Stack note.** The request text asks for React 19, React Compiler, TanStack Query and Server Components.
This repository is Vue 3.5 + Inertia v3 + Pinia Colada, and `.opencode/rules/rules.md` forbids adding React or
TanStack Query. The audit and every recommendation below use the Vue stack.

**Discrepancy to read first.** The request lists "Phase 1: past appointment dates are blocked in the forms and
the dashboard calendar" and "Phase 2: each validation message is now printed once" in the past tense. **That is
not what is on disk.** HEAD is `9d5df38` (`add: Cruds Module Frontend`), the tree was clean, and the code below
shows neither phase implemented. If those phases were done in another checkout (`aquashield-react*`,
`aquashield-vue`), they are not in this one. Phase 4 ("two small cleanups") names nothing, so it was not audited.

---

## 0. Fix status (2026-12-06)

Nothing was committed. Nothing was checked in a browser. Each phase passed `npm run module:done`
(Phase 3: vitest 103 files / 656 tests, PHPStan 0 errors, Pint passed, Pest 2,351 / 2,351).
Sections 1–6 below describe the code **before** the fixes.

| Finding | State                   | What changed                                                                                                                                            |
| ------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1      | Fixed                   | Zod rejects a past day on `date`; `createAppointmentFormSchema`, `createRescheduleSchema`                                                               |
| F2      | Fixed, browser not seen | `BoardCalendar` ignores a click before today; past cells get `aq-cal-past` (`dayCellClass`, per Context7)                                               |
| F3      | Fixed                   | `pastSlotField` rejects a start at or before the current minute, in the lead's region zone                                                              |
| F4      | Fixed                   | Closures and leads: client + server. Create is a FormRequest rule; an update is judged against the stored date in `PastDateGuard` (only a changed date) |
| F5      | Fixed                   | `starts_at` shown once, under Time; `FormErrorSummary` removed from CRUD forms and every dialog                                                         |
| F6      | Fixed, browser not seen | Appointment, reschedule, closure and lead dates use the existing `DatePickerField` (past days disabled); `DateField` stays for the other forms          |
| F7      | Fixed                   | Same zone helper as F3; the region zone wins over the browser's                                                                                         |
| F8      | Fixed                   | Tests for each rule, for "printed once", and for the calendar click gate                                                                                |

Known limits: an error key with no field (for example `latitude` on the user form) is no longer listed
anywhere in a CRUD form; the dialogs route `status` and `starts_at` to the `failure` alert. Past cells use
FullCalendar's `isPast` (browser day) while the click gate uses the company zone, so they can differ for a
few hours around midnight. The picker swap changes keyboard and screen-reader use of those dates (a
popover calendar instead of the native input); only jsdom and axe tests cover it. The server judges "today"
in the default-region zone, which is the most lenient zone, so it never rejects a date the lead's own
region zone accepts. `FormErrorSummary` stays on Settings, Post, Campaign and Social Media, where a
message still prints twice.

## 1. Summary

| Area                                               | Result       | Why                                                                          |
| -------------------------------------------------- | ------------ | ---------------------------------------------------------------------------- |
| Past dates, appointment forms (create, reschedule) | **FAIL**     | Only a native `min` hint; the Zod schema accepts any date (F1)               |
| Past dates, dashboard calendar                     | **FAIL**     | Clicking a past day opens the dialog with that date pre-filled (F2)          |
| Same-day past time                                 | **FAIL**     | Client checks the date only; the server rejects `startsAt < now` (F3)        |
| Past dates, closures and lead dates                | **WARN**     | No client or server rule; a product decision is needed first (F4)            |
| Duplicated validation messages                     | **FAIL**     | Summary and inline message both render; `starts_at` renders three times (F5) |
| Server-side past-date guard                        | PASS         | `BookingGuard.php:40` throws; unit test exists (`BookingGuardTest.php:57`)   |
| Types, lint, unit tests                            | PASS         | `vue-tsc` exit 0, `oxlint` exit 0, vitest 99 files / 607 tests pass          |
| Test coverage of the two behaviours                | **FAIL**     | No test asserts a past-date block or a single message (F8)                   |
| Browser behaviour, production CSP                  | NOT VERIFIED | No browser automation in this run                                            |

Overall: **WARN**. The server is safe, because no past appointment can be saved. The defect is the client:
the user finds out only after a round trip, and the error then prints three times.

## 2. Stack inventory

Versions of record are in `.opencode/rules/rules.md` (Vue 3.5.46, `@inertiajs/vue3` 3.11.0, Reka UI 2.12.0,
Zod 4.6.7, FullCalendar 7.1.5, TypeScript 6.0.3). **They were not re-checked against `package.json` or the
lockfile in this run.** Counts from the graph: 334 Vue files, 267 TypeScript files.

## 3. Findings

### HIGH

**F1 — A past appointment date is not blocked on the client.** CONFIRMED (code) · NOT VERIFIED (browser) · HIGH

- Evidence: `DateField.vue:35-47` renders a native `<input type="date">` and forwards `min` through `$attrs`.
  `AppointmentFormFields.vue:158` passes `:min="minDate"` and `Appointments/Edit.vue:126` passes
  `:min="todayIso(appointment.timezone)"`. Both forms are `novalidate` (`Edit.vue:117`, `FormBody.vue:43`).
  The schemas only check the shape: `appointment.ts:27` and `appointment.ts:51` are
  `z.string().regex(ISO_DATE, 'Choose a date')`.
- Mechanism: a native `min` styles the picker and sets `:invalid`. With `novalidate` nothing reads it on submit,
  and typing a date is not prevented. I did not run a browser; this is the HTML constraint-validation model, and it
  was not looked up in this run.
- Impact: the user submits a past date, waits for the 422/JSON error, then sees it three times (F5).
- Smallest fix: add the past-date rule to the Zod schema (see F3 for the timezone-aware form), and keep `min` as
  the visual hint.
- Verify: unit test `date = yesterday` fails with a message on `date`; component test submits and sees no request.

**F2 — The dashboard calendar opens the scheduling dialog for past days.** CONFIRMED · HIGH

- Evidence: `BoardCalendar.vue:60-64` emits `dateClick` for any day when `canSchedule`. `Dashboard.vue:249-254`
  copies it to `scheduleDate`; `ScheduleAppointmentDialog.vue:45` seeds `date: defaultDate`. No `validRange` or
  past-day styling is set in `options` (`BoardCalendar.vue:75-89`).
- Mechanism: the dialog opens with a past date prefilled. The picker `min` does not clear an already-set value,
  and the schema (F1) accepts it.
- Impact: the most obvious path to a past booking is open, and past cells look clickable.
- Smallest fix: in `onDateClick`, ignore a date earlier than `todayIso(timezone)`, using the same helper the form
  uses. For the visual state, use the FullCalendar v7 option for past cells — **its name was not verified**; check
  it with Context7 against 7.1.5 before writing it. Do not guess the option name.
- Verify: test that a click on yesterday emits nothing and a click on today emits the date.

**F3 — Same-day past time passes the client; the server rejects it.** CONFIRMED · HIGH

- Evidence: `BookingGuard.php:40` is `startsAt->lessThan($now)`, so 09:00 today at 14:00 is refused. The client
  `min` is a date (`AppointmentFormFields.vue:69`) and the time field has no cross-field rule.
- Mechanism: `todayIso()` answers "which day"; nothing answers "is this slot already over in the region zone".
- Smallest fix: one helper in `lib/date.ts` that returns the region zone's wall-clock "now" as `YYYY-MM-DD HH:mm`
  (`Intl.DateTimeFormat.formatToParts`, as `todayIso` already does), and a `superRefine` comparing
  `startsAtFrom(date, time)` with it. The schemas are module-level constants and the zone depends on the picked
  lead's region (`AppointmentFormFields.vue:64-68`), so export a factory such as
  `appointmentFormSchema(timezone: () => string | undefined)`. Edit.vue's zone is static (`appointment.timezone`).
  Keep the server as the authority; the client rule only fails early.
- Verify: with a fixed clock, 09:00 today at 14:00 fails; 15:00 passes; a Houston/Florida pair changes the answer
  near midnight UTC.

**F5 — A validation message is printed two or three times.** CONFIRMED · HIGH (UX) / MEDIUM (a11y)

- Evidence, two causes:
  1. **Summary plus inline.** `FormErrorSummary.vue:70-92` lists every error, while `FieldShell.vue:82` →
     `FieldMessages.vue:22-29` prints the same error under its field. Both carry `role="alert"`. 25+ forms mount
     the summary (for example `FormBody.vue:61`, `Appointments/Edit.vue:113`, `CatalogForm.vue:133`,
     `ProductForm.vue:91`, `BlogCategoryForm.vue:84`, `Users/Create.vue:87`).
  2. **`starts_at` fans out.** The server answers one key, `starts_at`
     (`AppointmentController.php:111`; `bootstrap/app.php:131` for JSON). The forms map it to both fields:
     `AppointmentFormFields.vue:156` (`errors.date ?? errors.starts_at`) and `:174`
     (`errors.time ?? errors.starts_at`); `Edit.vue:128` and `:144` do the same. Date + Time + summary = **3**.
- Impact: noise, and a screen reader announces each message twice or three times.
- Rule conflict: `frontend/SKILL.md` §10 says "long forms add `FormErrorSummary`; short access forms use
  `useFocusFirstInvalid`". The CRUD forms are short, but mount the summary anyway.
- Smallest fix, in two parts:
  - **`starts_at`:** show it under **Time** only (the slot is the date + time pair; the summary link focuses
    `starts_at`, which has no control, so map it to `time` in the summary). Remove `?? errors.starts_at` from the
    Date field in the four places above.
  - **Summary:** pick one rule and apply it everywhere. **Recommended:** CRUD forms and dialogs use
    `useFocusFirstInvalid` (already in `lib/forms.ts:297`) plus `FormAlert` for errors no field owns; keep
    `FormErrorSummary` only for the genuinely long forms (Settings, Post, Campaign). That needs a decision on the
    threshold and an edit to §10 so the skill and the code agree.
- Verify: a test that submits an invalid form and asserts `getAllByText(message)` has length 1 — for the
  `starts_at` server error as well as a Zod error.

### MEDIUM

**F4 — Closures and lead dates accept past dates; neither side has a rule.** CONFIRMED (absence) · POTENTIAL RISK · MEDIUM

- Evidence: `bulkClosureSchema` (`availability.ts:71-85`) checks `to >= from` only; `BulkClosureDialog.vue:68,78`
  and `ExceptionFormFields.vue:43` pass no `min`. `BulkRangeExceptionRequest.php:24` and
  `SaveAvailabilityExceptionRequest.php:25` have no past rule. Lead dates: `lead.ts:25-28,57-58` are shape-only,
  `LeadForm.vue:347-362` has no `min`, and `StoreLeadRequest.php:52-53` / `UpdateLeadRequest.php:55-56` are
  `date_format` only.
- Why this is a decision, not a bug: `inspection_status` includes `completed` (`lead.ts:60`), so a past
  inspection date is legitimate, and an old lead may carry a stale `follow_up_date` that must still save. Closing
  a past day is meaningless, but history may be wanted.
- Recommendation (needs your answer): closures → `min = today`, client and server; `follow_up_date` → not before
  today **only when the value changed**; `inspection_date` → past allowed only when status is `completed` or
  `declined`. Mirror each rule in the FormRequest, or the client rule is only advice.

**F6 — The date input and the calendar popover are two controls; the enforcing one is unused.** CONFIRMED · MEDIUM

- Evidence: `DatePickerField.vue:106-114` passes `min-value` to the Reka calendar, which disables earlier days.
  No `.vue` file mounts it (search for `DatePickerField` finds no importer). Every date form uses the native
  `DateField`.
- Option: swap the appointment and closure dates to `DatePickerField` with `:min`. It cannot be typed past, but
  it is a UX change (a popover, a different keyboard model). **Not verified in a browser or for the 4.5:1 and
  focus rules.** Keep the Zod rule either way.

**F8 — No test covers either behaviour.** CONFIRMED · MEDIUM

- Evidence: searching `*.test.ts` for `past|min=|yesterday|todayIso` finds only `post.test.ts:47`
  (campaign/post scheduling). `appointments-pages.test.ts`, `availability.test.ts` and `LeadKanban.test.ts` have
  none. The schema tests do not assert a message count.

### LOW

**F7 — `todayIso(undefined)` falls back to the browser zone.** CONFIRMED · LOW
`AppointmentFormFields.vue:68-69`: with no lead region and no `timezone` prop, `min` uses the browser's day while
the server uses the region zone at submit. It is off by at most one day near midnight, and the F3 rule fixes it.

## 4. Vue migration assessment

The app is already on Vue. Nothing in this scope is a migration blocker. The open items are the ones the repo
already lists in `docs/VUE-MIGRATION.md`: ported screens are not checked in a browser or under the production
CSP. Rollback for any fix below is a `git revert` of one phase. Acceptance criteria: the tests named in each
finding pass, the closing gate exits 0, and a manual pass confirms (a) a past day on the dashboard calendar does
nothing, (b) one message per error.

## 5. Action plan (phase by phase, nothing applied)

| Phase | Work                                                                                                           | Findings       |
| ----- | -------------------------------------------------------------------------------------------------------------- | -------------- |
| 1     | Timezone-aware past rule in `appointment.ts` + `lib/date.ts` helper; gate `BoardCalendar` `onDateClick`; tests | F1 F2 F3 F7 F8 |
| 2     | `starts_at` shown once (Time only); summary rule for CRUD forms and dialogs; §10 updated; one-message tests    | F5             |
| 3     | Closures and lead dates, once you decide the rules; mirror in the FormRequests                                 | F4             |
| 4     | Optional: `DatePickerField` for appointment and closure dates                                                  | F6             |

Quick wins (small, low risk): drop `?? errors.starts_at` from the Date field (4 lines); gate `onDateClick`.

## 6. Verification log

- **Graph tools actually called** (project `C-Users-Lenovo-Herd-aquashield`): `list_projects`, `index_status`
  (ready, 15,099 nodes, 58,773 edges; indexed 2026-12-05T20:40Z), `get_architecture` (overview, packages),
  `search_graph` (one query: LeadAppointment module names), `check_index_coverage` (9 cited files: all
  `no_recorded_issue`, **but `freshness: metadata_changed`**, so every claim was confirmed by reading the source).
  `trace_path` and `get_code_snippet` were **not** called: the evidence is in templates and schemas the graph
  resolves poorly, so I read the files directly. Negative claims (no past-date test, no `DatePickerField`
  importer, no past rule in the FormRequests) rest on grep, not on the graph.
- **Files read:** `lib/date.ts`, `lib/forms.ts` (1-330), `DateField.vue`, `DatePickerField.vue`, `FieldShell.vue`,
  `FieldMessages.vue`, `FormErrorSummary.vue`, `FormBody.vue`, `AppointmentFormFields.vue`,
  `ScheduleAppointmentDialog.vue`, `Appointments/Edit.vue`, `BoardCalendar.vue`, `Dashboard.vue` (235-275),
  `BulkClosureDialog.vue`, `ExceptionFormFields.vue`, `AvailabilityMonthGrid.vue`, `Availability/Index.vue`
  (190-230), `LeadForm.vue` (335-375), `Leads/Create.vue` (40-70), the three LeadAppointment schemas,
  `campaigns/schemas/schedule.ts`, `AppointmentController.php` (98-122), `BookingGuard.php`, the LeadAppointment
  FormRequests, `.opencode/skills/frontend/SKILL.md`, `SKILL-ARCHITECTURE.md`, `docs/agent/codebase-graph.md`.
- **Commands:** `npm run types:check` → exit 0. `npm run lint` → exit 0. `npx vitest run` → 99 files, 607 tests
  passed (jsdom prints "HTMLCanvasElement getContext not implemented" six times; unrelated).
- **Not run:** `npm run module:done`, `module:codegen`, `syn:check`, PHP tests, any browser.
- **Docs consulted:** none. Context7, Firecrawl and Tavily were **not** called, because no claim here depends on
  a library API I could not read in the source. The FullCalendar v7 option for past cells (F2) and the native
  date-input behaviour (F1) are flagged as unverified for that reason.
- **Not verified:** F1 in a real browser; the `DatePickerField` UX (F6); Phase 4; whether the Phase 1–2 work exists
  on another checkout; the installed versions against the lockfile.

Would you like me to apply the corrections phase by phase?
