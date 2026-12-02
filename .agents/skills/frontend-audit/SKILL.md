---
name: frontend-audit
description: Read-only, evidence-based audit of the frontend (Vue 3.5 target, React code today). Produces a PASS/FAIL/WARN report with file:line evidence and a prioritized plan; does not modify application files.
---

> Generated from `.opencode/commands/frontend-audit.md`. `$ARGUMENTS` means the text given with the request.

# FRONTEND AUDIT

**Target:** `$ARGUMENTS`. If empty, audit `resources/js/` and the Laravel/Inertia points that affect it.

**Read-only.** Do not edit application files, install dependencies, run migrations or touch
production. The only file this run may create is the report.

## 0. Mandatory first step: codebase memory

**Complete this before reading, planning or editing any code.**

1. `index_status`: is the graph present and fresh? Re-index only if missing or stale.
2. `get_architecture`: which modules own what.
3. `search_graph` → `trace_path` → `get_code_snippet` for the code in scope.
4. `check_index_coverage` for every path you will cite or change; confirm negative claims with search.

Read files directly for routes, configuration, templates and anything the graph cannot address. If the
tool is unavailable, say so and use targeted search; never skip silently. Report the calls actually
made. Details: `docs/agent/codebase-graph.md`.

## 1. Prepare

1. Orient from the graph (`docs/agent/codebase-graph.md`). The graph resolves `.vue` templates poorly:
   read the file before calling a component, prop or emit unused.
2. Read `.opencode/skills/frontend/SKILL.md`, `SKILL-ARCHITECTURE.md`, `owasp/`, and the sections of
   `frontend/REFERENCE-review.md` that the scope touches. `PRINCIPLES/SKILL.md` governs any
   abstraction you recommend.
3. Detect what is installed (`package.json`, lockfile, `tsconfig.json`, `vite.config.js`,
   `components.json`, `composer.json`).
4. **If the code is React**, say so first. Audit `.tsx` against `SKILL-REACT-LEGACY.md`, assess Vue
   migration readiness against `docs/VUE-MIGRATION.md`, and do not report React code as a Vue defect.
5. Verify version-sensitive claims (`docs/agent/research.md`). Documentation must match the installed
   major.

## 2. Audit

For each area in scope, trace real execution paths (interaction → component → composable or visit →
route → controller → response → UI):

types and contracts · state ownership (Inertia / URL / local / Pinia / Colada) · reactivity and
rendering · memory and lifecycle · async races · tables · forms · accessibility · security ·
performance and bundle · testing and observability · architecture and the invariants in
`SKILL-ARCHITECTURE.md` §4.

Run read-only checks that exist (`npm run types:check`, `npm run lint`, `npm run test:unit`).

## 3. Findings

Each finding has: `file:line`, evidence, failure mechanism, impact, smallest fix, how to verify,
confidence (HIGH / MEDIUM / LOW) and status (CONFIRMED / POTENTIAL RISK / NOT VERIFIED).

Severity: **CRITICAL** security, data exposure or outage · **HIGH** broken workflow, race, serious
performance or accessibility barrier · **MEDIUM** reliability, accessibility or architecture ·
**LOW** optional.

Never invent a finding, measurement or tool call. No performance claim without a measurement.

## 4. Report

Write `frontend-audit-report.md` at the project root (or the requested path, never inside served or
source folders):

1. **Summary** — overall health, PASS / FAIL / WARN / NOT VERIFIED by area.
2. **Stack inventory** — detected versions; unknown stays unknown.
3. **Findings** — grouped by severity.
4. **Vue migration assessment** — blockers, phases, rollback, acceptance criteria.
5. **Action plan** — quick wins, security and reliability, structure, optional.
6. **Verification log** — graph tools used, files read, commands and results, docs consulted, what was
   not verified (browser automation is not installed).

End with: "Would you like me to apply the corrections phase by phase?"
