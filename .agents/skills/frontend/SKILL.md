---
name: frontend
description: Vue 3.5 + Inertia v3 + strict TypeScript rules — mandatory 3.5 APIs, shadcn-vue on Reka UI, Pinia for client state, Pinia Colada server state, TanStack Table v9, Tailwind v4 token-first styling, Zod forms, FullCalendar v7 Vue, motion-v, and the security checklist. For file placement see frontend-architecture.
---

# FRONTEND — Vue 3.5 + Inertia v3 + shadcn-vue

> File placement and layers → `frontend/SKILL-ARCHITECTURE.md`.
> Security → `owasp/SKILL.md`.

## Baseline

`resources/js/` is Vue. Versions: `rules.md`. What is still unverified: `docs/VUE-MIGRATION.md`.

> **Vue version policy.** 3.5 is the floor and the ceiling. Vue 3.6 is still a release candidate
> (`3.6.0-rc.17` on 2026-12-02) and is not adopted without a dated decision.

> **One choice per concern.** Server state is Pinia Colada — **do not install
> `@tanstack/vue-query`**. UI primitives are shadcn-vue — **no PrimeVue, Volt or a second component
> library**. Routing is Inertia — **no `vue-router`**.

---

## 0. Token-first styling

Never hardcode a colour. No hex, no `bg-red-600`, no `bg-[#1b1b18]`. Use a semantic token class
(`bg-surface-0`, `text-surface-700`, `bg-aq-elevated`, `text-aq-ink-soft`) or `var(--token)`.

`resources/css/app.css` keeps this order: `tailwindcss`, `./globals.css`, `tw-animate-css`, the
shadcn-vue base styles, `@fontsource-variable/geist`, then
`@custom-variant dark (&:is(.dark *));`. Take the exact base-style import from the CLI output.

`@source` must cover `../**/*.vue` and `../**/*.ts`, or classes are silently dropped from the build.
Tailwind v4 has no `tailwind.config.js` and no PostCSS pipeline; `@theme` in `globals.css` is the only
token mapping. `globals.css` is framework-neutral and survives the migration unchanged.

## 1. Dark mode

The `.dark` class on `<html>`, and nothing else. No `data-theme`, no `.light`.

- The first-paint script in `resources/views/app.blade.php` is authoritative: it reads `app:theme`
  and writes `.dark` before the stylesheet.
- `useTheme()` in `resources/js/lib/theme.ts` owns persistence afterwards. It is the only source of
  truth; do not add a second theme store.
- Light is the default: no stored preference means light. If you change that default,
  change the blade script and `lib/theme.ts` together or the page flashes.
- The storage key is `app:theme`. `app:theme` and `theme` are different stores.

## 2. Accessibility — WCAG 2.2 AA

Every interactive element reachable by keyboard, with a visible focus ring that is never removed.
Every image has alt text. Every form field has a `<label for>`. Every icon-only control has
`aria-label`. Dialogs trap focus and restore it on close. Colour contrast ≥ 4.5:1 for body text.

`useId()` generates any id used in an `aria-*` relationship — never a random string, never an index.
Reka UI primitives already implement focus management; do not re-implement it around them.

## 3. Vue 3.5 — mandatory APIs

```vue
<script setup lang="ts">
const { rows, total = 0 } = defineProps<{ rows: UserData[]; total?: number }>();
const emit = defineEmits<{ select: [id: string] }>();
const open = defineModel<boolean>('open', { required: true });
const input = useTemplateRef('input');
const uid = useId();
</script>
```

- **`<script setup lang="ts">` only.** No Options API, no mixins, no event bus.
- **Reactive props destructure** with JS defaults; `withDefaults` is not used. A destructured prop
  passed to a watcher or composable needs a getter: `watch(() => total, …)`.
- **`useTemplateRef()`** for template refs, **`useId()`** for ids, **`defineModel()`** for every
  `v-model`, **`defineSlots()`** for scoped slots.
- **Composables** take `MaybeRefOrGetter<T>` and normalise with `toValue()`.
- **`computed` for derivation.** A `watch` that only writes another ref is a bug waiting for a race.
- A watcher that starts a timer, request or subscription registers **`onWatcherCleanup()`
  synchronously, before the first `await`**. Composable-owned resources use `onScopeDispose()`.
- `shallowRef` + whole replacement for large payloads; `markRaw` for third-party instances.
- Never mutate props.
- Keep components focused on one coherent reason to change.
- Clean up subscriptions, event listeners, timers and external resources.
- Keep state local; lift it only to the narrowest owner that needs it.
- Pick `ref`, `reactive`, `computed` or `shallowRef` from the reactivity actually required.
- A composable earns its place through reuse, lifecycle ownership or testability, not per method.
- No service, repository or factory layer between a component and a simple endpoint.
- Prefer native HTML and platform APIs when they meet the need accessibly.

### SOLID in Vue and TypeScript

Judgement defaults; the general form is in `PRINCIPLES/SKILL.md` §5.

- **SRP:** separate complex business logic from presentation when it is justified.
- **OCP:** extend through props, slots and composition; no speculative plugin system.
- **LSP:** an implementation keeps the behaviour its type promises, not only its shape.
- **ISP:** small, focused props, emits and composable returns.
- **DIP:** domain rules do not depend needlessly on a concrete transport or SDK.

### Loading states

| Situation                              | API                                             | What the user sees                    |
| -------------------------------------- | ----------------------------------------------- | ------------------------------------- |
| First load of a query panel            | `state.status === 'pending'`                    | `<Skeleton>` shaped like the panel    |
| Filter or page change over loaded data | `placeholderData` + `asyncStatus === 'loading'` | Previous rows stay, inline busy state |
| Inertia deferred prop                  | `<Deferred data="…">` with a `#fallback` slot   | Skeleton in the deferred slot         |
| Lazy heavy widget (calendar, 3D)       | `defineAsyncComponent` with `loadingComponent`  | Skeleton at the widget's dimensions   |

A skeleton mirrors the final layout. No spinner-only full page, no layout shift on reveal.

## 4. TypeScript

`strict: true`, `noEmit`. **Zero `any`** — no `any`, no `as any`, no implicit `any`, no `@ts-ignore`.
Use `unknown` plus a narrowing guard.

**Pin `typescript` to `~6.0.3`.** `vue-tsc` embeds the JavaScript compiler API, which TypeScript 7.0
does not ship. The type check is `vue-tsc --noEmit` and covers every `.ts` and `.vue` file; plain
`tsc` cannot read `.vue`. Never "fix" that with a `*.vue` shim that types every component loosely.
Revisit when TypeScript 7.1 and Vue Language Tools v4 are both stable (7.1 was beta on 2026-12-02).

Set `forceConsistentCasingInFileNames: true`: production builds run on Linux.

**Backend types are generated, never hand-written.** `php artisan typescript:transform` writes
`resources/js/generated/generated.d.ts` from the Spatie `Data` classes. Hand-writing an interface
that mirrors a `Data` class is how `any` and silent drift get in.

## 5. Inertia 3

```ts
// resources/js/app.ts
createInertiaApp({
  resolve: (name) => {
    const pages = import.meta.glob<{ default: DefineComponent }>('./Pages/**/*.vue');
    const page = pages[`./Pages/${name}.vue`];
    if (!page) throw new Error(`Inertia page not found: ${name}`);
    return page().then((module) => module.default);
  },
  setup({ el, App, props, plugin }) {
    createApp({ render: () => h(App, props) })
      .use(plugin)
      .use(createPinia())
      .use(PiniaColada)
      .mount(el);
  },
});
```

Never use `eager: true` for page globs — it puts every page in the entry chunk.

Layouts are persistent: `defineOptions({ layout: AppLayout })` per page, plus `<Head title>`.
Navigation is `<Link>`. Visits use `router.visit(url, { preserveState: true, preserveScroll: true })`
or `router.reload({ only: [...] })`. `useHttp()` is for plain JSON calls that are not page visits —
**network I/O belongs in a module composable, not a page** (architecture invariant 1).

**v3 breaking changes:** `Inertia::lazy()` → `Inertia::optional()`; `router.cancel()` →
`router.cancelAll()`; Axios, `qs` and `lodash-es` are no longer bundled; ESM-only, Node ≥ 24.

**SSR is off** (`INERTIA_SSR_ENABLED=false`); there is no `bootstrap/ssr/` bundle.

## 6. shadcn-vue on Reka UI

Components are **source code you own** in `resources/js/Components/ui/`:

```bash
npx shadcn-vue@latest add button dialog select table skeleton
```

- **`shadcn-vue` is never a dependency**: its CLI pulls in vulnerable packages. Run it with `npx` and
  check `package.json` and `app.css` afterwards. Its stylesheet is vendored in
  `resources/css/shadcn-vue.css`; do not import it from the package.
- `components.json`: a `reka-<style>` style, `typescript: true`, `tailwind.config: ""`, CSS variables,
  `lucide` icons. **Aliases are spelled as the directories are** (`@/Components`,
  `@/Components/ui`, `@/lib/utils`) — a lowercase `@/components` resolves on Windows and breaks the
  Linux build. Check the imports in every generated file.
- Composition uses Reka UI's `as-child`.
- `Skeleton` is the loading primitive. Do not hand-roll `animate-pulse` divs.
- Variants live in the primitive (`cva`). Do not re-style a primitive with a long `class` at every
  call site; edit the primitive.
- `cn()` from `@/lib/utils` merges classes.
- Icons come from **`@lucide/vue`** (`lucide-vue-next` is deprecated; check what the CLI writes).
  Decorative icons get `aria-hidden="true"`.
- No `radix-vue` (replaced by Reka UI), no PrimeVue, no second library.

## 7. Server state — Inertia props, then Pinia Colada

**Choose the transport before writing the screen.**

| Data belongs to                                          | Transport                                    |
| -------------------------------------------------------- | -------------------------------------------- |
| A page visit (list, show, edit)                          | Inertia props + `router.visit` / reloads     |
| A panel that outlives the visit (polling, inbox, widget) | Pinia Colada in `Modules/{ctx}/composables/` |
| Client-only UI state                                     | component refs, or Pinia when truly shared   |

Never fetch the same endpoint both ways on one screen. Never copy Inertia props or query data into a
Pinia store.

```ts
// Modules/SavedViews/composables/useSavedViews.ts
export const savedViewsQuery = defineQueryOptions((resource: string) => ({
  key: ['saved-views', resource],
  query: ({ signal }) => fetchSavedViews(resource, signal),
  staleTime: 60_000,
  gcTime: 300_000,
}));

export function useSavedViews(resource: MaybeRefOrGetter<string>) {
  const queryCache = useQueryCache();
  const list = useQuery(() => savedViewsQuery(toValue(resource)));
  const save = useMutation({
    mutation: (input: SaveSavedViewInput) => postSavedView(toValue(resource), input),
    onSettled: () => queryCache.invalidateQueries({ key: ['saved-views', toValue(resource)] }),
  });

  return { list, save };
}
```

- It is `key` and `query`, not `queryKey` and `queryFn`. Do not paste TanStack Query snippets.
- Every query declares `staleTime` and `gcTime`. The key covers every input that changes the response.
- Paginated lists use `placeholderData: (previous) => previous`.
- Pass `signal` to `fetch`, or cancellation does nothing.
- **Colada 2.0:** `invalidateQueries` no longer rejects when a refetch fails — read the query's error
  state instead of relying on `catch`.
- Do not define a query inside a long-lived store; it never becomes inactive.
- On logout: `queryCache.cancelQueries()`, then remove every entry from `queryCache.getEntries()`, and
  reset user-specific stores.

## 8. TanStack Table v9 — the table engine

```ts
const features = tableFeatures({ rowPaginationFeature, rowSortingFeature });

const table = useTable({
  features,
  columns,
  data: () => props.rows, // a ref or getter, never `.value`
  get rowCount() {
    return props.total;
  },
  getRowId: (row) => row.uuid,
  state: {
    get pagination() {
      return pagination.value;
    },
    get sorting() {
      return sorting.value;
    },
  },
  onPaginationChange: onPaginationChange,
  onSortingChange: onSortingChange,
  manualPagination: true,
  manualSorting: true,
  manualFiltering: true,
});
```

- `useVueTable` and the `get*RowModel` options do not exist in v9. Check the installed adapter's docs
  for how reactive options must be passed before copying an example.
- **Server-first.** Lists set all three `manual*` flags and register no client row models. The browser
  never sorts, filters, slices or paginates rows it received from the server.
- Read state with `table.atoms.<slice>.get()` or `table.store.get()`, inside `computed`.
  `getState()` is v8.
- Render cells with `<FlexRender>`. Keep `columns` and `features` referentially stable.
- Change handlers receive a value **or** an updater function; resolve both, and reset `pageIndex` on
  a sort or filter change.
- The table kit in `Components/DataTable/` is the app-level composition: toolbar, filters, bulk bar,
  export, empty state. It renders rows in the order given.

## 9. Filters and exports — one contract

Search (debounced, minimum length) · status select · date range. Compose them with `lib/table.ts`
into the **single** URL shape the server reads. The URL is the state: reload, back/forward and a saved
view resolve to the same table. The export endpoint is built from the same state, so a filtered
export matches the screen. Validate `date_from <= date_to` before sending.

## 10. Feedback and notifications

Flashed `status` and `error` messages are Sonner toasts: `Components/FlashToaster.vue`, mounted once
in `AppLayout`, top right: confirmations for five seconds, errors until closed. Never mount a second
`Toaster`. Form failures are field errors, never toasts. **Each message prints once.** CRUD forms,
access forms and dialogs show it under its field only, call `useFocusFirstInvalid` for focus, and use
`FormAlert` for what no field owns (`FormBody` does both for every dialog). `FormErrorSummary` repeats
what the fields show, so it is reserved for multi-section screens (Settings, Post, Campaign, Social
Media) where the invalid field can be off screen. A server key that spans two fields (an appointment's
`starts_at`) is shown under one of them. Use a `Dialog` for
destructive confirmation. Never `window.confirm()` or `window.alert()`.

## 11. Forms

One path: `useZodForm` from `@/lib/forms` + the field components from `@/Components/Forms`. Inertia's
`useForm` owns the request and the 422 bag; Zod owns the client schema; server errors win. Do not add
vee-validate or TanStack Form beside it.

```ts
const { form, errors, submit, touch, clearError } = useZodForm({
  initial: { email: '', remember: false },
  schema,
});
const onSubmit = () => submit(() => form.post('/login'));
```

- Schemas live in `Modules/{ctx}/schemas/` and export the schema plus a `z.infer<>` type.
- Use a kit field, not a bare input: it wires `label for`, `aria-describedby`, `aria-invalid` and a
  `role="alert"` error.
- `submit(action)` validates, focuses the first `[aria-invalid="true"]` control, then calls Inertia.
- Guard re-entry with `form.processing`; Enter bypasses a disabled button.
- Uploads use the dropzone components; they revoke object URLs and reorder by keyboard.

## 12. FullCalendar 7 — Vue connector

Views are subpath exports of the connector and `temporal-polyfill` is a required peer.

```ts
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/vue3/daygrid';
import timeGridPlugin from '@fullcalendar/vue3/timegrid';
import interactionPlugin from '@fullcalendar/vue3/interaction';
```

Never install the removed `@fullcalendar/daygrid`-style packages. v7 renamed `eventClassNames` →
`eventClass` and the event colour options → `eventColor` / `eventContrastColor`.

## 13. Animation

- CSS first. Every interactive state carries a `transition-*` and a duration.
- Entrances: `.aq-enter` / `.aq-word` on load, `v-reveal` (`lib/reveal.ts`) on scroll.
- `<Transition>` / `<TransitionGroup>` for enter, leave and list moves. Do not re-wrap a primitive
  that already animates.
- **`motion-v`** only for layout, gesture or scroll-linked work that CSS cannot do, lazy-loaded.
  Nothing uses it today. Never install `framer-motion`.
- Never exceed 0.4 s for interaction feedback, never scale past 1.04 on hover, respect
  `prefers-reduced-motion`.
- A loop longer than five seconds must stop under `.aq-still`, set by `Components/MotionToggle.vue`
  (WCAG 2.2.2). CSS loops do automatically; a script loop reads `useMotionPause()`.

## 14. Security

The frontend is not a trust boundary. Render capabilities from server props (`canCreate`,
`authPermissions`), never from a role string. Never expose secrets, internal ids or raw error text.

**`v-html` is forbidden on user input.** The one exception is the server-sanitised post body, with a
comment saying so. Never `eval()` or `new Function(string)`. Never bind an unvalidated URL to `:href`.
Ship the runtime-only Vue build; runtime template compilation needs `unsafe-eval`.

**CSP:** headers and nonce are owned by `owasp/STACK.md` §5. Verify Reka UI overlays under the real
policy; components that inject styles need the nonce passed through its config provider.

## 15. Failure, sessions and polling

- Show app copy only: `userMessage(cause, fallback)` from `lib/http`. Never `cause.message`.
- A write handles refusals and network loss: `writeFailureHandlers` or `formFailureHandlers`.
- A poll stops with `shouldStopPolling` (refusals only, so a server restart does not end it) and
  pauses in a hidden tab.
- A new background poll route goes into `EnforceIdleSession::UNATTENDED_ROUTES`, or it keeps an
  idle session alive.
- Client state of a signed-in user is dropped in `lib/session-teardown.ts`.
- `app.ts` and what it imports ship on every page: keep validators and other heavy libraries out,
  and compare the entry size when adding an import.

## 16. Before merging a page

Walk §0–§15, then check: `<Head title>` and a layout, loading/empty/error states, keyboard use, and a
clean closing gate. Deeper review checklists: `frontend/REFERENCE-review.md`.
