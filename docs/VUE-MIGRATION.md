# React → Vue 3.5 migration: architecture review

Reviewed 2026-12-02. Rules for the target code: `.opencode/skills/frontend/`. Decisions: shadcn-vue
(Reka UI), Pinia + Pinia Colada (not TanStack Query), TanStack Table v9, Inertia v3.

## What is healthy

- Backend: eleven modules (six FLAT, five PROGRESSIVE); the 72 tests in `tests/Architecture/` passed
  on 2026-12-02. The backend does not depend on the frontend framework.
- Types are generated from Spatie `Data` classes, so the contract carries over unchanged.
- The frontend layering (Pages / Layouts / Components / Modules / lib) maps one to one onto Vue.
- Design tokens in `resources/css/globals.css` are framework-neutral.

## State of `feat/vue-migration` (2026-12-03)

**Every screen exists in Vue; no `.tsx` file is left.** Do not merge before the browser checks below:
nothing has been checked in a real browser or under the production CSP.

Ported: `lib/`, `Components/ui` (shadcn-vue layout on Reka UI, hand-ported to keep the app's variants),
the form and DataTable kits, the app shell and layouts, and every page and module.

Verified on 2026-12-03: `types:check`, `lint`, `format:check` and `build` pass, and 485 unit tests pass.
Every page name Laravel renders has its `.vue` file.

`tests/Architecture/FrontendBoundariesTest.php` pins `PostContent.vue` as the one `v-html` sink.
`FrontendRouteLinksTest.php` checks literal links.

### Dashboard and Leads (ported 2026-12-02)

`Pages/Dashboard.vue` with its calendar, the five `Pages/Leads/` screens and the `LeadAppointment`
components they need. Not yet checked in a browser or under the production CSP; check these there:

- Calendar: theme and palette in both colour modes, event focus and Enter, day click.
- Drawer to schedule dialog: focus must end inside the dialog.
- Kanban: drag and drop, and the "Move to" menu inside a draggable card.
- Lead picker: scrollbar dragging inside the suggestion list.

Behaviour that differs from the React version, on purpose:

- "Move to" is a menu, not a `<select>` that could move a lead on each arrow key (WCAG 3.2.2).
- The dashboard scope locks while a stage move is in flight, and scope visits and prop reloads share
  the `lib/visits` queue.
- The leads table returns to page 1 when the scope changes from anywhere.
- A rejected delete shows inside the open dialog.
- `TextField` resyncs the input when its parent rejects what was typed.

### Welcome, Users and Settings (ported 2026-12-02)

`Pages/Welcome.vue` with its 3D scene, the five `Pages/Users/` screens and `Pages/Settings/Profile.vue`.
Not yet checked in a browser or under the production CSP; check these there:

- Welcome: scroll reveals, and the WebGL scene on desktop and on a low-end phone.
- Settings: photo crop and removal, passkey enrolment, the password gate, two-factor setup.
- Users: bulk actions, and the address autocomplete on Create and Edit.

Behaviour that differs from the React version, on purpose:

- The Users page owns the bulk "processing" flag; the bar that used to own it unmounts on reload.
- Removing a saved profile photo works: `AvatarCropperField` emits `remove`.
- The security panels mount only while their tab is open, so recovery codes and the QR do not stay in
  memory. Two-factor secrets are plain refs, not a Pinia Colada cache.
- Failed passkey removals show inside the open dialog.
- Regenerating recovery codes takes the revoked codes off the screen first.

`vite.config.js` and `vitest.config.ts` carry TresJS `templateCompilerOptions`; restart `npm run dev`
after pulling.

### BlogCategories and AccessControl (ported 2026-12-03)

The four `Pages/BlogCategories/` screens and the `Pages/AccessControl/` roles and permissions screens.
Not yet checked in a browser or under the production CSP; check these there:

- Blog categories: image upload on create and on edit (a `PUT` with a file).
- Roles: the permission matrix with the full catalogue (scroll and typing speed).
- Permissions: create and rename dialogs, including the discard prompt.

Behaviour that differs from the React version, on purpose:

- A rejected role or permission delete (403, 404, server or network failure) shows inside the dialog;
  these use `writeFailureHandlers` from `lib/inertia-errors.ts`.
- Flashed messages are Sonner toasts (`FlashToaster`), top right. A confirmation leaves after five
  seconds; an error stays until closed (decided 2026-12-03; it replaces the inline `FlashBanner`).

### CompanyData, form components, Appointments and Availability (ported 2026-12-03)

`Pages/CompanyData/Edit.vue`, the four `Pages/Appointments/` screens, the three `Pages/Availability/`
screens and `CurrencyField`, `DatePickerField`, `DropzoneField`, `ImagesDropzone` and
`SortableList`. The five components have tests but no screen uses them yet. Not yet checked in a
browser or under the production CSP; check these there:

- Company data: brand asset upload and removal, the signature pad, the address autocomplete, and the
  tab that owns an error when you pick it from the summary.
- Availability: the month grid in both colour modes, the weekly hours dialogs, the holiday sync.
- `DatePickerField` and `SortableList`: the popover under the CSP, drag and drop.

Behaviour that differs from the React version, on purpose:

- A rejected delete or lifecycle action (403, 404, server or network failure) shows on the screen
  or inside the open dialog.
- The month grid keeps the previous month while the next loads and shows its own retry on failure;
  there is no Suspense boundary.
- The company website is a link only when it starts with `http://` or `https://`.

### Backups, Campaigns, Posts and SocialMedia (ported 2026-12-03)

Not yet checked in a browser or under the production CSP; check these there:

- Posts: the Tiptap editor (its injected styles carry the CSP nonce), the link popover, applying an AI
  draft, cover upload.
- Campaigns: the Studio status poll, video preview and captions, the 9:16 layout.
- Backups: queuing a run and watching it finish; quarantine and restore.
- SocialMedia: idea generation, package generation across a page refresh, image regeneration, exports.

Behaviour that differs from the React version, on purpose:

- Polling uses `autoRefetch`. The campaign status poll stops in a hidden tab.
- The post editor now follows a value set from outside, so an applied AI draft appears in it.
- Untouched ad copy follows a regenerated script instead of keeping the old text.
- A hand-added or edited social idea starts a fresh form each time it opens.
- Failed writes (403, 404, server or network) show on the screen or inside the open dialog.

### Conventions set by the ported code

- `AppLayout` is a persistent layout (`defineOptions({ layout: AppLayout })`); each page renders
  `<Head>` and `<PageHeader>`. `AuthLayout` is a wrapper component.
- Fields take `v-model` and emit `blur`; native attributes fall through. Use `v-autofocus`
  (`lib/autofocus.ts`): the HTML attribute does not focus content rendered after load.
- Table cells are `#cell-{columnId}` slots. Bulk actions are enabled with `can-bulk-delete` and
  `can-bulk-restore`.
- Import components by file, never through a barrel: a barrel put every field (phone metadata,
  signature pad, maps loader) in the sign-in bundle.
- Composables return refs; destructure them.

### Open

| Area                      | Needed                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `Components/Forms/README` | still documents the React API                                                        |
| React leftovers           | the `.tsx` globs in tests and oxlint; then this document and `SKILL-REACT-LEGACY.md` |
| Agent guidance            | `AGENTS.md` and the rules still say the code on disk is React                        |
| Table kit README          | still documents the React API                                                        |
| Cropper                   | try `AvatarCropperField` in a browser, under the production CSP                      |
| Failed queries            | decided 2026-12-03: retried twice when transient (`lib/query-retry.ts`)              |
| Lint                      | oxlint skips templates; evaluate `eslint-plugin-vue`                                 |
| `scripts/module-make.mjs` | backend only; write `.vue` pages by hand or extend the generator                     |

`npm audit --omit=dev` reports no vulnerabilities.

`shadcn-vue` is not a dependency: its CLI added 8 high findings. Its stylesheet is vendored in
`resources/css/shadcn-vue.css`. Check `package.json` and `app.css` after running the CLI.

## Library map

Versions checked against npm on 2026-12-02. OSV.dev reported no known vulnerability for the direct
versions it was asked about; it does not cover transitive dependencies.

### Replace

| React (removed)                                       | Vue (installed)                                | Note                                     |
| ----------------------------------------------------- | ---------------------------------------------- | ---------------------------------------- |
| `react`, `react-dom`                                  | `vue` 3.5.46                                   |                                          |
| `@inertiajs/react`                                    | `@inertiajs/vue3` 3.11.0                       |                                          |
| `@base-ui/react`                                      | `reka-ui` 2.12.0                               | Base of shadcn-vue                       |
| `shadcn` (dev)                                        | none; `shadcn-vue` 2.9.0 CLI through `npx`     | Stylesheet vendored, see above           |
| `lucide-react`                                        | `@lucide/vue` 1.86.0                           | Not `lucide-vue-next`: deprecated        |
| `@tanstack/react-query`                               | `pinia` 4.1.0, `@pinia/colada` 2.0.0           |                                          |
| (`refetchInterval`)                                   | `@pinia/colada-plugin-auto-refetch` 0.2.7      | See polling below                        |
| `@tanstack/react-table`                               | `@tanstack/vue-table` 9.3.1                    |                                          |
| `framer-motion`                                       | `motion-v` 2.13.0, `@vueuse/core` 15.1.0       |                                          |
| `@fullcalendar/react`                                 | `@fullcalendar/vue3` 7.1.5                     | `temporal-polyfill` >= 1.0.7             |
| `@tiptap/react`                                       | `@tiptap/vue-3` 3.35.1                         | `pm` and `starter-kit` stay              |
| `react-day-picker`, `date-fns`                        | shadcn-vue Calendar, `@internationalized/date` |                                          |
| `cmdk`                                                | shadcn-vue Command                             | No extra package                         |
| `react-easy-crop`                                     | `cropperjs` 2.3.1                              | Not yet tried against the production CSP |
| `@react-three/fiber`, `@react-three/drei`             | `@tresjs/core` 5.12.0 (`three` stays)          | See 3D below                             |
| `@vitejs/plugin-react`, `babel-plugin-react-compiler` | `@vitejs/plugin-vue` 6.1.1                     |                                          |
| `@testing-library/react`, `@testing-library/dom`      | `@vue/test-utils` 2.6.0                        |                                          |
| `typescript` 7.0.2                                    | `typescript` ~6.0.3, `vue-tsc` 3.3.14          | `vue-tsc` cannot run on TypeScript 7     |
| `@types/react`, `@types/react-dom`                    | none                                           |                                          |
| oxlint `react` plugins                                | oxlint `vue` plugin                            | `eslint-plugin-vue` still to evaluate    |

### Keep

`tailwindcss`, `zod`, `three`, `signature_pad`, `libphonenumber-js`, `@googlemaps/js-api-loader`,
`temporal-polyfill`, `@fontsource-variable/geist`, `tw-animate-css`, `class-variance-authority`,
`clsx`, `tailwind-merge`, `cn`, `vite`, `vitest`, `jsdom`, `axe-core`, `laravel-vite-plugin`,
`@inertiajs/vite`.

- `laravel-echo` and `pusher-js` stay for planned realtime work. Add `@laravel/echo-vue` when it
  starts.
- `cn` and the `cn()` in `resources/js/lib/utils.ts` (`clsx` + `tailwind-merge`) do the same job.
  Later, `export { cn } from 'cn';` can replace the local one and drop both libraries.
- `composer.json` needs no change for this migration.

### Not installed, decide when needed

- `vue-draggable-plus`: drag and drop uses the native HTML5 API today; port it as is first.
- `vue-sonner`: the frontend skill asks for one Sonner, while `FlashBanner` rejects a second
  notification system.
- Forms: no `vee-validate`; the frontend skill sets `useZodForm`.

### Notes

- 3D: `BrandMarkScene.vue` and `BrandMarkParticles.vue` in the sibling `aquashield-vue` project
  already use `@tresjs/core`. Compare them with the React versions before reusing.
- Polling: the auto-refetch plugin keeps polling in a hidden tab. Pause the query with `enabled` and
  `useDocumentVisibility`.

## Strategy

One Inertia app renders one framework. Choose one:

1. **Long-lived branch (default).** Migrate the whole view layer, merge when the gate is green.
   Freeze React features meanwhile or port them twice.
2. **Two entry points.** A second root view and Vite entry for migrated route groups
   (`Inertia::setRootView`), with full page loads between the two apps. Costs two bundles and two
   layouts, but ships incrementally.

Suggested order: tooling and bootstrap → layouts and `Components/ui` → forms and table kits → one
FLAT module end to end → remaining modules → calendar, editor, 3D → delete React, this document and
`SKILL-REACT-LEGACY.md`.

## Open items

- `Pinia Colada` 2.0.0 was released on 2026-11-30; check for patch releases before pinning.
- Verify Reka UI overlays against the production CSP early.
- `.cbmignore` still excludes old Vue reference folders; none of its patterns excludes new `.vue`
  sources, but check after the first `.vue` file is indexed.
