---
name: backend-new
description: Builds production-grade Laravel backend modules using evidence-driven architecture, security-first design, minimal justified layers, tests, code generation and verified gates. Progressive architecture is earned by explicit triggers; otherwise a flat CRUD module.
---

> Generated from `.opencode/commands/backend-new.md`. `$ARGUMENTS` means the text given with the request.

# BACKEND NEW

**Request:** `$ARGUMENTS`. If empty, ask for the module scope. This command implements.

## 0. Mandatory first step: codebase memory

**Complete this before reading, planning or editing any code.**

1. `index_status`: is the graph present and fresh? Re-index only if missing or stale.
2. `get_architecture`: which modules own what.
3. `search_graph` → `trace_path` → `get_code_snippet` for the code in scope.
4. `check_index_coverage` for every path you will cite or change; confirm negative claims with search.

Read files directly for routes, configuration, templates and anything the graph cannot address. If the
tool is unavailable, say so and use targeted search; never skip silently. Report the calls actually
made. Details: `docs/agent/codebase-graph.md`.

## 1. Scope

1. State behaviour, acceptance criteria, constraints and exclusions. Ask only about blocking
   ambiguity: authorization, tenancy, destructive behaviour, data meaning, external side effects.
2. Route it: simple CRUD (one aggregate, 3–8 fields, no invariants) → `/backend-new-crud`. Unclear or
   large scope → `SSD/SKILL.md`.
3. No destructive or production operations unless explicitly requested and scoped.

## 2. Discover

1. Orient from the graph (`docs/agent/codebase-graph.md`); find the closest module and affected
   consumers.
2. Read `.opencode/rules/rules.md`, `backend-php/SKILL.md`, `SKILL-ARCHITECTURE.md`, `owasp/`, and
   `PRINCIPLES/SKILL.md` before adding any abstraction.
3. Check installed packages (`composer show`); research proportionally (`docs/agent/research.md`).
   No dependency changes without approval.

## 3. Plan

Before writing files (skip the ceremony for trivial changes):

- FLAT or PROGRESSIVE, with the trigger evidence (`SKILL-ARCHITECTURE.md` §4).
- Invariants, and the test that enforces each.
- Contracts: inputs, validation, `Data` responses, errors, permissions and ownership.
- Schema: constraints, indexes for real access patterns, transaction boundaries, data safety.
- Side effects: jobs, events, external calls, retry and idempotency behaviour.
- Files and their responsibilities.

## 4. Implement

Schema → domain and application behaviour → persistence and adapters → HTTP (validation,
authorization, mapping) → routes and provider → audit trail. In PROGRESSIVE, define ports inside and
let adapters conform. Add only what the request needs: no export, cache, queue or API version without a
requirement. Open the relevant sections of `backend-php/REFERENCE-review.md`.

UI work goes through `/frontend-new`. Keep Inertia prop names stable.

## 5. Test

Per `SKILL-ARCHITECTURE.md` §3 row 15: happy path, 401, 403, 422, invariants and state transitions;
a DB-free test with a fake port for PROGRESSIVE; filters, jobs, exports and concurrency where they
exist. Test behaviour. Never weaken a test to pass.

## 6. Verify

Test order: `.opencode/rules/rules.md`, "When tests run". No test before the change; only the module's
tests while iterating.

- Review the diff: no unrelated changes, secrets, debug code or dependency drift; authorization and
  migrations checked; no unjustified layer.
- Last, one of these, once: `npm run module:codegen` when a `Data` class, enum, model or controller
  changed (it includes `module:done`); otherwise `npm run module:done` (`docs/agent/gate.md`).
- Update the "Last gate" record in `docs/agent/gate.md`.
- Re-index changed symbols.

## 7. Report

Module and mode (with evidence) · files · security and invariants · database decisions · exact
commands and results, including what was not run · graph tools used · limitations and accepted debt.
