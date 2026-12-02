---
name: frontend-react-legacy
description: Maintenance rules for the React 19 code that still exists while the frontend migrates to Vue 3.5. Load only when editing an existing .tsx or React .ts file. Delete this file when the last .tsx is gone.
---

# React maintenance rules (temporary)

Applies **only** to fixing or extending code that is already React. New architecture decisions follow
the Vue skills. Do not rewrite a screen to Vue as a side effect of a bug fix, and do not add a new
React dependency or pattern.

Installed versions: `package.json`. The full pre-migration skill is in git history
(`git show 9516a8d:.opencode/skills/frontend/SKILL.md`).

- React 19 function components; `ref` is a prop; `useId()` for generated ids; `useEffectEvent()` for
  non-reactive effect logic. React Compiler is on: no reflexive `useMemo` / `useCallback`.
- shadcn/ui on **Base UI** in `Components/ui/`; composition uses the `render` prop.
- Network I/O only in `Modules/{ctx}/hooks/`. Server state is Inertia props for a page visit,
  TanStack Query (`queryOptions` with `staleTime` + `gcTime`) for panels that outlive it.
- TanStack Table v9 `useTable`, server-side (`manualPagination` / `manualSorting` /
  `manualFiltering`). Never re-sort or slice server rows.
- Forms: `useZodForm` + `Components/Forms`. No second form or toast library.
- Zero `any`; backend types are generated; tokens only, no raw colours.
- `dangerouslySetInnerHTML` only in `Pages/Posts/components/PostContent.tsx`.
- `lucide-react` icons; `framer-motion` for animation, with reduced-motion support.
- On logout, clear the TanStack Query cache.
- Gate: `npm run module:done` (`tsc --noEmit`, oxlint, Vitest, build, PHP checks).
- The invariants are enforced by `tests/Architecture/FrontendBoundariesTest.php`.
