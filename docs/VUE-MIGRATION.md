# React → Vue 3.5 migration: architecture review

Reviewed 2026-12-02. Rules for the target code: `.opencode/skills/frontend/`. Decisions: shadcn-vue
(Reka UI), Pinia + Pinia Colada (not TanStack Query), TanStack Table v9, Inertia v3.

## What is healthy

- Backend: eleven modules (six FLAT, five PROGRESSIVE); the 72 tests in `tests/Architecture/` passed
  on 2026-12-02. The backend does not depend on the frontend framework.
- Types are generated from Spatie `Data` classes, so the contract carries over unchanged.
- The frontend layering (Pages / Layouts / Components / Modules / lib) maps one to one onto Vue.
- Design tokens in `resources/css/globals.css` are framework-neutral.

## Current size

251 `.tsx` files, 0 `.vue` files. This is a rewrite of the view layer, not a configuration change.

## Blockers to handle in the migration

| Area                      | Today                                                                | Needed                                                                                              |
| ------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| TypeScript                | 7.0.2                                                                | `~6.0.3` + `vue-tsc`; `vue-tsc` cannot run on 7.0                                                   |
| Entry                     | `resources/js/app.tsx`                                               | `app.ts`; update `@vite` and remove `@viteReactRefresh` in `app.blade.php`                          |
| Vite / Vitest             | `@vitejs/plugin-react` + React Compiler                              | `@vitejs/plugin-vue`                                                                                |
| `tsconfig.json`           | `.ts`/`.tsx`, casing check off                                       | include `.vue`, `forceConsistentCasingInFileNames: true`                                            |
| `components.json`         | `base-nova`, lowercase aliases                                       | `reka-*` style, aliases matching disk casing                                                        |
| Tailwind `@source`        | `*.tsx`                                                              | `*.vue`                                                                                             |
| Architecture tests        | glob `.tsx`, check `dangerouslySetInnerHTML` and `@tanstack/react-*` | glob `.vue`, `v-html`, `@pinia/colada`, `composables/`                                              |
| Lint                      | oxlint with `react` plugins                                          | `vue` plugin; evaluate `eslint-plugin-vue` for template and a11y rules, which oxlint does not cover |
| Tests                     | Testing Library React                                                | `@vue/test-utils` or `@testing-library/vue`                                                         |
| `scripts/module-make.mjs` | backend only; renders `Inertia::render('{Module}/Index')`            | write the matching `.vue` pages by hand or extend the generator                                     |

## Libraries without a one-to-one swap

`@react-three/fiber` + `drei` (TresJS or plain three.js), `react-day-picker` (shadcn-vue Calendar),
`react-easy-crop` (choose a Vue cropper), `cmdk` (shadcn-vue Command), `framer-motion` (`motion-v`),
`lucide-react` (`@lucide/vue`), `@tiptap/react` (`@tiptap/vue-3`), `@fullcalendar/react`
(`@fullcalendar/vue3`).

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
