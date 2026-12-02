---
name: ssd-artifact
description: Runs Spec-Driven Development for a new backend module, service or API — 7 phases, each producing a file the next consumes, with mandatory real-time research before the technical plan. Not for simple CRUD, which has a generator.
---

> Generated from `.opencode/commands/ssd-artifact.md`. `$ARGUMENTS` means the text given with the request.

# SSD ARTIFACT

The flow, its gates and its templates are defined in `.opencode/skills/SSD/SKILL.md`. **Read that
file first** — it is the source of truth. This command only states when to use it and the shape of
the output.

## When to run it

Use for a new module, a new service or a new API where the scope is **not** already agreed.

Do **not** use it for:

- simple FLAT CRUD → `npm run module:make` (see `/backend-new-crud`)
- a change with a clear scope inside an existing module → read that module's `ARCHITECTURE.md`, then code
- a bug fix → fix it, and add the test that was missing

Escalating out of SSD mid-flow is allowed and often correct: a module specced as PROGRESSIVE that
turns out to be CRUD should be demoted, not layered.

## Phases

Run the seven phases of the skill in order, with their gates and templates. Research is part of
Phase 3 (`docs/agent/research.md`); versions of record are in `.opencode/rules/rules.md`.

## Golden rule

**Never skip from spec straight to code.** If the user asks for one phase only, still use that phase's
format and say which earlier phases you assumed or are missing.

## Output

5 lines per phase: the artifact written, the gate that passed, the open questions, and what the next
phase needs from the human. At the end, the traceability table: every user story → code file → test.
