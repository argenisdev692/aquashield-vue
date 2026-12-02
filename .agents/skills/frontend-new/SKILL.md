---
name: frontend-new
description: Builds a production-ready frontend module on the project's Vue 3.5 target stack, following the frontend skills, with tests and the closing gate.
---

> Generated from `.opencode/commands/frontend-new.md`. `$ARGUMENTS` means the text given with the request.

# FRONTEND NEW — Vue 3.5

**Feature request:** `$ARGUMENTS`. If empty, ask for the module scope; do not invent a feature.

## 0. Mandatory first step: codebase memory

**Complete this before reading, planning or editing any code.**

1. `index_status`: is the graph present and fresh? Re-index only if missing or stale.
2. `get_architecture`: which modules own what.
3. `search_graph` → `trace_path` → `get_code_snippet` for the code in scope.
4. `check_index_coverage` for every path you will cite or change; confirm negative claims with search.

Read files directly for routes, configuration, templates and anything the graph cannot address. If the
tool is unavailable, say so and use targeted search; never skip silently. Report the calls actually
made. Details: `docs/agent/codebase-graph.md`.

## Migration gate

Check that Vue is installed (`resources/js/app.ts`, `@inertiajs/vue3` in `package.json`). While the
app is still React, do not add `.vue` files: stop and ask whether the task belongs to the migration
(`docs/VUE-MIGRATION.md`) or should be built following `SKILL-REACT-LEGACY.md`.

## 1. Understand

1. Restate behaviour, acceptance criteria and exclusions. Ask only about blocking ambiguity
   (permissions, destructive actions, data meaning).
2. Find the closest existing module.
3. Read `.opencode/skills/frontend/SKILL.md`, `SKILL-ARCHITECTURE.md` and `owasp/`; open the sections
   of `frontend/REFERENCE-review.md` that apply, and `PRINCIPLES/SKILL.md` before adding an abstraction.
4. Check installed versions; research only version-sensitive behaviour (`docs/agent/research.md`).

## 2. Design

State, briefly, before writing:

- Data source per screen: Inertia props, or a Colada query for a panel that outlives the visit.
- Client state owner, if any, and the URL shape for filters, sort and page.
- Files to create, using only the folders `SKILL-ARCHITECTURE.md` §8 justifies.
- Backend contract: generated types, routes, permissions. Backend gaps go through `/backend-new`.
- Loading, empty, error, success and unauthorized states.

## 3. Build

Smallest complete solution, reusing `Components/ui`, the table kit, the form kit and `lib/`. Follow the
skills; do not restate them here. Add accessibility as you build, not afterwards. No placeholders, no
speculative features, no unrelated changes, no new dependency without a stated reason.

## 4. Test and verify

- Main flow, validation and server errors, empty and loading states, permissions, cancellation or
  unmount where async exists, keyboard access for custom interaction.
- Run `npm run module:done` (`module:codegen` if backend contracts changed). Report real output.
- E2E tooling is not installed: say it was not verified.
- Review the diff, then re-index if symbols changed.

## 5. Report

Module and files · state and data decisions · dependencies added · checks run with results ·
accessibility and manual checks done or not done · limitations.
