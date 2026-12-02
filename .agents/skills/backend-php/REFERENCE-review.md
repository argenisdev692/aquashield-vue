---
name: backend-review-reference
description: Deep review checklists for the Laravel backend — Eloquent and database performance, migrations, transactions and concurrency, queues, cache, filters, exports, API contract and production readiness. Load only the sections a task touches.
---

# Backend review reference

Things to **check**, not new rules: rules live in `backend-php/` and `owasp/`. Apply only what the code
in scope touches. Recommend infrastructure changes only with workload evidence.

## 1. Eloquent and database

- N+1, lazy loads, over-fetching, unnecessary hydration, duplicate queries, expensive counts.
- `with` / `load` / `withCount` / `withExists` / `whereHas` / `withWhereHas`; load only what the
  operation needs.
- `chunkById`, `lazyById`, cursor pagination for large sets; query builder where models add nothing.
- Indexes follow real predicates and ordering; weigh selectivity and write cost; use `EXPLAIN` for
  critical queries. No functions on indexed columns that defeat the index.

## 2. Migrations and integrity

- Foreign keys, unique and check constraints, nullability, cascade or restrict chosen on purpose.
- `uuid` columns and indexes per the repo convention (internal numeric id, public UUIDv7).
- Reversible where practical; safe on existing data; large or destructive changes need a rollout plan.

## 3. Transactions and concurrency

- Short transactions; no external calls inside.
- Races, unique constraints, atomic updates, `lockForUpdate` or optimistic locking, deadlock retries.
- `afterCommit` for side effects; idempotency for repeatable critical operations; an outbox only for a
  demonstrated reliable-delivery need.

## 4. Queues

- Idempotent handlers; `ShouldBeUnique` / `WithoutOverlapping` where needed.
- Tries, backoff, failed-job handling; job timeout shorter than the connection's `retry_after`.
- Dispatch after commit; stale serialized models; memory growth in long workers; queue separation.

## 5. Cache

- Clear key scope, TTL and invalidation; tenant and user isolation; no sensitive data under shared keys.
- Stampedes (`Cache::lock`, `Cache::flexible`); do not cache cheap queries.

## 6. Search, filters and dates

- Allowlisted filter and sort keys; no unsafe raw SQL.
- `from <= to`; timezone and inclusive boundaries (`>= start`, `< next day`).
- Pagination consistent with filters; list and export share the same contract.

## 7. Exports

- Chunked or streamed; queued when expensive; same permission and tenant scope as the list.
- Spreadsheet formula injection (`Shared\Support\SpreadsheetCell`); temporary file cleanup; duplicate
  export guard; signed, expiring downloads.

## 8. HTTP contract

- Methods and status codes, consistent error shape, rate limits, caps on payload and pagination.
- `Data` shapes, no sensitive attributes, no mass assignment.
- Scramble output matches real requests and responses; docs routes gated in production.

## 9. Observability and production

- Audit trail: actor, subject, before/after, allowlisted fields. Kept separate from diagnostic logs;
  retention and growth considered.
- Timeouts on external calls, correlation ids, failed-job visibility.
- Config, route and event caching, OPcache, slow queries, payload size.

## 10. Tests

- Critical flows, authorization (401/403), validation (422), concurrency, jobs, exports, filters.
- Behaviour over coverage percentages; no test weakened to pass a gate.
