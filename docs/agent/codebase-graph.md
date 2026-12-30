# Codebase graph (`codebase-memory-mcp`) — how to use it

The short rule is in `.opencode/rules/rules.md`.

## This repository

- Graph project: `C-Users-Lenovo-Herd-aquashield` (derived from the path; never pass `name:`).
  `…-aquashield-react` is a different checkout; do not query it.
- `.cbmignore` lists what is not indexed: generated output, runtime state, superseded documents.

## Orientation sequence

A first request ("go to X", "fix Y", "review Z") is an orientation request, not a blind edit.

| #   | Call                              | Answers                       |
| --- | --------------------------------- | ----------------------------- |
| 1   | `index_status`                    | is the index alive, how stale |
| 2   | `get_architecture`                | which modules own what        |
| 3   | `search_graph(name_pattern)`      | does it exist, qualified name |
| 4   | `trace_path` → `get_code_snippet` | callers and implementation    |
| 5   | `check_index_coverage(paths)`     | is the cited evidence indexed |

- **Scout** (provisional): steps 1 and 3. No negative claims.
- **Verify** (default for a change): steps 1, 3, 4, 5.

## Context economy

- Retrieve by symbol. Read a whole file when you will edit it or the graph cannot address it
  (Blade, `routes/*.php`, config, `.md`, `.vue` templates).
- Ask `search_graph` for names only (`fields`, `detail: "ids"`); check `has_more`.
- After an edit, inspect `git diff` or the changed section instead of re-reading the whole file.
- Wide exploration can go to the `codebase-memory-scout`, `codebase-memory` or
  `codebase-memory-auditor` subagents **when your tool allows subagents and the user has not
  restricted them**. Give the project, tier, scope and question.

## Reliability

- Coverage is best-effort. Confirm a negative claim with `search_code` or grep.
- Zero callers in the graph does not mean unused: Actions and Queries are injected by the container.
  Search their call sites with `search_code` or grep.
- Routes are runtime closures the indexer cannot resolve: read `routes/*.php`.
- A Blade view is not evidence of a backend feature.
- `parse_partial` on these is a parser limit, not a defect; never rewrite source to silence it:
  `clone($obj, [...])` (`CacheablePrompt.php` and several Campaigns and SocialMedia DTOs), a call inside
  a Blade directive argument, Tailwind v4 `@custom-variant` / `@source`. Some `.vue` files and tests are
  also flagged; grep the flagged ranges.
- `freshness: metadata_changed` with `status: no_recorded_issue` means the file changed after the
  record; confirm with `search_code` and say so.
- `vendor/` and `node_modules/` never answer a question about this app. Installed versions come from
  `composer show` and `package.json`; package APIs from Context7.

## After a change

Re-index when a symbol, route or `implements` was added, renamed or removed:
`index_repository(repo_path: "C:/Users/Lenovo/Herd/aquashield", mode: "full")`, then `index_status`
and `check_index_coverage` on changed paths. Uncommitted edits are invisible to git-based change
detection.

Report the tier, the graph tools actually used, and which files were read directly and why. Never
claim a call that was not made.
