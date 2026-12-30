---
name: backend-audit
description: Audits a module or the whole backend against the architecture, security, audit-trail and test rules. Produces a PASS/FAIL/WARN checklist with file:line and a prioritized plan. Read-only; it does not modify files unless the user explicitly authorizes fixes afterwards.
---

> Generated from `.opencode/commands/backend-audit.md`. `$ARGUMENTS` means the text given with the request.

# BACKEND AUDIT

**Target:** `$ARGUMENTS`. If empty, audit `app/`, `src/`, `routes/`, `database/`, `config/` and tests.

**Read-only.** Do not edit, create or delete files, install dependencies, change schema, or run codegen
or `module:done` (both rewrite files). Allowed: `composer analyse`, `composer pint:test`,
`composer audit`. Tests run only in §4, as the last step before the report.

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

1. Orient from the graph (`docs/agent/codebase-graph.md`); list `src/Modules` from disk and name the
   scope. An audit of only the shell must say so.
2. Read the rules. **The checklist is generated from them, not remembered:**
   `.opencode/rules/rules.md`, `backend-php/SKILL.md`, `SKILL-ARCHITECTURE.md` (§2, §3, §5, §11) and
   `owasp/SKILL.md` + `STACK.md`.
3. Open the sections of `backend-php/REFERENCE-review.md` that the scope touches.
4. Check installed versions (`composer show`); verify version-sensitive claims
   (`docs/agent/research.md`). Check known items in `docs/agent/security-status.md`.

## 2. Checklist

For every applicable rule: `PASS` · `FAIL` (`file:line` + one sentence) · `WARN` (judgement, state it)
· `N/A` (state why). Include each invariant row of `SKILL-ARCHITECTURE.md` §3 with its enforcement; a
`review` row nobody reviewed is a `FAIL`.

- Security items are never `WARN`.
- An invariant with no enforcing test is a `WARN` at best.
- A skill that claims something the code does not do is a `FAIL` against the skill.
- A rule not in a skill is `PROPOSED`, listed separately.

## 3. Findings

`file:line`, evidence, impact, smallest fix, how to verify, confidence (HIGH / MEDIUM / LOW).
Severity: **CRITICAL** security or data corruption · **HIGH** broken workflow, serious performance or
concurrency · **MEDIUM** reliability, query inefficiency, architecture · **LOW** optional.

Never invent findings, measurements or tool results. Preferences are not defects.

## 4. Tests — last

Run no test until the checklist and the findings are written. Then:

- **Module target:** `php artisan config:clear`, then `npm run test:module -- {Module}`.
- **Whole backend:** if the "Last gate" record in `docs/agent/gate.md` covers the current code, run
  nothing and cite it. Otherwise `php artisan config:clear`, then
  `php artisan test --parallel --compact`, once.

A failing test is a finding: add it before reporting. Do not update the record; an audit does not run
the gate.

## 5. Report

1. Summary and score.
2. Checklist.
3. Findings by severity.
4. Action plan: security and integrity, performance, reliability, structure, optional.
5. What is well done, and what was not verified (commands run, tests run or record cited, graph
   tools, docs consulted).

End with: "Would you like me to apply the fixes phase by phase?"
