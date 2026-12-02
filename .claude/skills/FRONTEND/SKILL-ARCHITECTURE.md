---
name: frontend-architecture
description: Directory tree, layer boundaries and file placement for the Vue 3.5 + Inertia v3 frontend. Covers the @ alias resolution, shadcn-vue primitives in Components/ui, the layer import matrix with its verifiable invariants, module composable placement, and where server and client state live.
---

# FRONTEND ARCHITECTURE — directory tree and layers

> Rules, patterns and APIs → `frontend/SKILL.md`.
> Security → `owasp/SKILL.md`.
> The React tree that exists today → `frontend/SKILL-REACT-LEGACY.md`.

## 1. The target tree

This is the **target** layout. It keeps the directories the React app already uses, so the migration
changes file contents and extensions, not the shape of the project.

```
src/                         PHP only: backend modules and Shared (never frontend files)

resources/
├── css/
│   ├── app.css              Tailwind v4 entry — import order and @source are load-bearing
│   └── globals.css          ALL design tokens
├── js/
│   ├── app.ts               createInertiaApp + Pinia + PiniaColada
│   ├── Components/
│   │   ├── ui/              shadcn-vue source on Reka UI — CODE-OWNERSHIP, committed
│   │   ├── DataTable/       server-first table kit + CrudDialog + export/filters
│   │   └── Forms/           field kit, buttons, dropzones
│   ├── Layouts/             AppLayout.vue + AuthLayout.vue
│   ├── lib/                 framework-light helpers (forms, table, http, theme, …)
│   ├── Modules/{Context}/
│   │   ├── composables/     THE ONLY network boundary (invariant 1); Colada options live here
│   │   ├── schemas/         Zod schemas + z.infer<> types
│   │   ├── stores/          optional Pinia stores: shared client state only
│   │   └── components/      optional module-private UI
│   ├── Pages/{Context}/     Index, Show, Create, Edit (+ page-private components/)
│   └── generated/           generated.d.ts from `typescript:transform`
└── views/app.blade.php      Inertia root — @inertia, @inertiaHead, @vite, theme nonce
```

There is no `resources/js/types/`, no `src/volt/` and no frontend code under `src/Modules/`.

## 2. The `@` alias

Vite aliases use first string-prefix match with no filesystem check, and a `find` ending in `/` never
matches. `vite.config.js` declares `@/pages`, `@/layouts`, then `@`, in that order; `tsconfig.json`
and `vitest.config.ts` mirror it exactly.

| Import                    | Resolves to                          |
| ------------------------- | ------------------------------------ |
| `@/Components/ui/button`  | `resources/js/Components/ui/button`  |
| `@/layouts/AppLayout.vue` | `resources/js/Layouts/AppLayout.vue` |
| `@/pages/Users/Index.vue` | `resources/js/Pages/Users/Index.vue` |
| `@/lib/table`             | `resources/js/lib/table`             |

Write every path with the casing on disk. Windows forgives `@/components`; the Linux build does not.
`.vue` imports keep their extension.

## 3. Layer import matrix

| Layer                        | May import                                           | Must not import      |
| ---------------------------- | ---------------------------------------------------- | -------------------- |
| `Components/ui/`             | `reka-ui`, `@lucide/vue`, `@/lib/utils`, other `ui/` | `Pages/`, `Modules/` |
| `Components/` (app)          | `ui/`, other `Components/`, `@/lib`, `@/layouts`     | `Pages/`             |
| `Layouts/`                   | `Components/`, `ui/`, `@/lib`                        | `Pages/`             |
| `Pages/`                     | everything                                           | —                    |
| `Modules/{ctx}/composables/` | `@/lib`, its own `schemas`/`stores`, `@/generated`   | `Pages/`, Components |
| `Modules/{ctx}/stores/`      | `pinia`, `@/lib`, `@/generated`                      | UI, network          |
| `Modules/{ctx}/schemas/`     | Zod, generated types                                 | Vue, network, UI     |
| `Modules/{ctx}/components/`  | `ui/`, `@/lib`, its own composables/schemas/stores   | `Pages/`             |
| `lib/`                       | framework-agnostic helpers, generated types          | `Pages/`, Components |

Pages are the top of the stack. Nothing imports them.

**Locality of behavior.** What changes together should live together.

> **Separate only along a boundary you can name. If you cannot name it, leave it local.**

A module's public surface, a transport, a UI primitive and a network boundary are nameable. "It is a
component" is not. A composable appears when there is network I/O or a second consumer, not for every
function. Two queries with the same shape and different endpoints are a coincidence.

`PRINCIPLES/SKILL.md` §1 and §7.

## 4. ARCHITECTURAL INVARIANTS (verifiable)

> **Enforcement status:** `tests/Architecture/FrontendBoundariesTest.php` and
> `FrontendRouteLinksTest.php` currently scan `.tsx` and enforce these on the React tree. Porting
> their globs to `.vue` is part of the migration. Until then, **for Vue code these are review-only.**

1. **Pages and Components MUST NOT call the network directly.** No `fetch(`, `XMLHttpRequest`,
   `WebSocket` or Axios. Network I/O lives in `Modules/{ctx}/composables/`. Non-GET `fetch` sends the
   `X-XSRF-TOKEN` header from `lib/http.ts`.
2. **Server state has one owner per screen.** Inertia props own a page visit; Pinia Colada owns a
   panel that outlives it. Pages and components do not import `@pinia/colada` or
   `@tanstack/vue-table`; the composable owns the key, fetcher, cache policy and table instance.
   `app.ts` is the single exception (it installs the plugins).
3. **Token discipline.** No hex, no `bg-[#…]`, no raw Tailwind palette class.
4. **Zero `any`.** No `any`, `as any`, `<any>`, `@ts-ignore` or `@ts-expect-error`.
5. **Server data is rendered as received.** No `.sort()`, `.slice()`, `.filter()` or `.reverse()` on
   rows from a paginated response.

Also carried over: every `hover:` / `focus-visible:` class list has a transition, every internal
`href="#anchor"` resolves to an `id`, every literal `href="/…"` resolves to a GET route, generated
declarations contain no `any`, and there is exactly **one** sanctioned `v-html` sink (the
server-sanitised post body).

Keyboard reachability, focus visibility and the `.dark`-only theming contract are review-only.

## 5. `Components/ui/` — shadcn-vue code ownership

Primitives are copies in the repo and are committed. CLI, aliases and customisation rules:
`frontend/SKILL.md` §6.

## 6. Where state lives

| State                     | Home                                             | Never                        |
| ------------------------- | ------------------------------------------------ | ---------------------------- |
| Server state (page visit) | Inertia props + `router.visit` / partial reloads | a query or a store copy      |
| Server state (panel)      | Pinia Colada in module composables               | mirrored into `ref` or Pinia |
| Filters, sort, page       | the URL                                          | a store                      |
| Local UI state            | component `ref` / `computed`                     | a global store by reflex     |
| Shared client state       | Pinia setup store in `Modules/{ctx}/stores/`     | `lib/`, `Pages/`             |
| Form draft                | `useZodForm` + `Components/Forms`                | a second form state owner    |
| Theme / sidebar           | `lib/theme.ts`                                   | anywhere else                |

A Pinia store needs a named state and at least two consumers that are not parent and child. Use
`storeToRefs()` when destructuring, never persist secrets or personal data, and reset user-specific
stores on logout.

## 7. Inertia conventions

- Page folders `PascalCase`; page files `Index|Show|Create|Edit.vue`.
- Persistent layout with `defineOptions({ layout })`, plus `<Head title>`.
- Optimistic updates: `router.optimistic(...)` or `form.optimistic(...)` before the visit.
- Fortify views point at Inertia pages; there are no `auth/*.blade.php` files.
- Deferred props: `Inertia::defer()` server-side, `<Deferred>` client-side.
- SSR is disabled. Do not add a `bootstrap/ssr/` bundle.

## 8. Add a folder only with a reason

`Modules/{ctx}/schemas/` — required once the module has a mutating form.
`Modules/{ctx}/composables/` — required once the module does network I/O.
`Modules/{ctx}/stores/` — only for shared client state.
`Modules/{ctx}/components/` — only when two or more pages of the module share a component.
`Pages/{Ctx}/components/` — only for page-private components.
`lib/` — only for code with no page or module ownership.

Document any new top-level folder in this file before merging it.
