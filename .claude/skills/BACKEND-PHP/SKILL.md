---
name: backend-php
description: PHP 8.6 and Laravel 13 rules — strict types, the genuine 8.6 feature set and what is not 8.6, deprecations banned in 13, Eloquent and N+1 rules, Spatie patterns, canonical Model/Data/Action/FormRequest/Pest contracts, routes, exports, resilience and the package map. For directory layout and complexity modes see backend-architecture.
---

# BACKEND-PHP — PHP 8.6 + Laravel 13

> Layout, layers and modes → `backend-php/SKILL-ARCHITECTURE.md`. Security → `owasp/`.
> Versions → `rules.md`.

## 0. Strict protocol

`declare(strict_types=1);` in every file. Native types everywhere: no untyped parameters, no `array`
where a shape is known, no `mixed` without narrowing at the boundary.

## 1. PHP 8.6 features

| Feature                                                                              | Use for                                                                |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Partial function application (`?`, `...`)                                            | a Closure with pre-filled arguments: `version_compare(?, '8.6', '>=')` |
| `\Time\Duration`                                                                     | elapsed time and timeouts; comparable with `min()` / `clamp()`         |
| `clamp()`                                                                            | bound a value in one call                                              |
| `SortDirection` enum                                                                 | typed sort direction                                                   |
| `Io\Poll`, `StreamException` / `StreamErrorMode`                                     | workers and stream I/O                                                 |
| Readonly property defaults                                                           | the default counts as initialization                                   |
| Parameter DocComments, `ReflectionProperty::isReadable()` / `isWritable()`           | tooling                                                                |
| `#[\Override]` on class constants and enum cases; enum `__debugInfo()`; URI builders | where it fits                                                          |

**8.5, still valid** — pipe `|>` (parenthesise closures on the right), `clone($obj, [...])`,
`Uri\Rfc3986\Uri`, `Uri\WhatWg\Url`, `array_first()` / `array_last()`, `#[\NoDiscard]`,
`FILTER_THROW_ON_FAILURE`, `curl_share_init_persistent()`. `clone($obj, [...])` respects `__clone()`,
property hooks and visibility, and may reassign `readonly` properties during the clone.

## 2. Do not mislabel versions

Pipe and `clone($obj, [...])` are **8.5**. Property hooks and asymmetric visibility are **8.4**
(static asymmetric visibility is 8.5). Partial application, `Duration`, `Io\Poll`, `clamp()` and
`SortDirection` are **8.6**. `clone $obj { ... }` was never implemented.

## 3. Never emit

| Do not                                                                                                                     | Use instead                         |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `HasVersion7Uuids`                                                                                                         | `HasUuids`                          |
| `VerifyCsrfToken`                                                                                                          | `PreventRequestForgery`             |
| `Inertia::lazy()`                                                                                                          | `Inertia::optional()` / `defer()`   |
| `JsonResource` for an endpoint the app reads                                                                               | Spatie `Data` (§5)                  |
| `dispatchSync()` in HTTP handlers                                                                                          | `dispatch()`                        |
| `Storage::disk()->url()` for private files                                                                                 | signed URLs                         |
| `dispatch()->afterResponse()` for durable work                                                                             | a queued job                        |
| `dd`, `dump`, `ray`                                                                                                        | nothing (an arch test fails)        |
| a raw string array in `$casts`                                                                                             | typed casts                         |
| a custom session handler without `create_sid()` and `validateId()`                                                         | both, or the framework handler      |
| `metaphone`, `mysqli_get_charset`, `mysqli_stmt_init`, `SplFileObject` CSV methods, `ArrayIterator` sort/serialize methods | maintained equivalents              |
| `return` inside `finally`                                                                                                  | restructure; it discards exceptions |
| `mb_ereg*`, `mb_split`                                                                                                     | PCRE with `u`                       |
| `is_double`, `is_long`, `is_integer`, `doubleval`                                                                          | `is_float`, `is_int`, `floatval`    |
| `spl_object_hash`                                                                                                          | `spl_object_id`                     |
| `strcoll`, `SORT_LOCALE_STRING`                                                                                            | `Collator`                          |
| an object passed to `array_walk` / `http_build_query`                                                                      | `get_object_vars()` first           |

PHP 8.6 turns more silent failures into `ValueError`, returns `false` on a failed flush in
`fclose()` / `file_put_contents()` / `copy()`, and `trim()` now strips `\f`.

## 4. Laravel 13

**Providers.** Only `app/Providers/` is auto-discovered; module providers are registered by hand.

**Models.** `HasUuids` with `uniqueIds()` returning `['uuid']`; the numeric `id` stays internal.
Declare `$fillable` or `#[Fillable]`; never `$guarded = []`.

**Strict mode** is split by environment:

```php
Model::shouldBeStrict(! $this->app->isProduction());
Model::preventLazyLoading();   // stays on in production, or the handler below never runs

if ($this->app->isProduction()) {
    Model::handleLazyLoadingViolationUsing(function ($model, $relation): void {
        logger()->warning('Lazy loading ['.$relation.'] on ['.get_class($model).']');
    });
}
```

**N+1.**

```php
User::with('posts:id,user_id,title')->withCount('posts')->get();      // named columns
Post::withWhereHas('author', fn ($q) => $q->where('active', true))->get();
```

Never a bare `with('posts')` on a list endpoint.

**Queued credential links.** After `fresh()`, re-check `trashed()`, lifecycle status and the
single-use marker before sending: `fresh()` ignores the soft-delete scope.

**Transactions** wrap multi-write operations only, never an HTTP call or a dispatch.

## 5. Spatie patterns

**Response shapes are `Data`**, for Inertia props and the app's own JSON: `typescript:transform`
generates the frontend types from them. The only exception is a **public API for third parties** that
needs JSON:API: use `JsonApiResource` in its own controller (`Http/Controllers/Api/`). Never both on
one endpoint.

**Never redeclare `Data::from()` or `Data::collect()`.** Spatie declares `from(mixed ...$payloads)`
and `collect(mixed $items, ?string $into = null)`; a narrower signature is a fatal error. Add a
`fromModel()` factory instead.

**LogsActivity** uses the v5 namespaces:

```php
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;
```

**Permissions:** `permission:*` middleware on routes. The frontend receives permissions, never roles.

## 6. Routes

- Web (Inertia + session) is primary; API (Sanctum) is for external and mobile clients.
- Every mutating verb carries a permission check; UUID params use `->whereUuid('uuid')`.
- Mutations validate with a `FormRequest` (or a `Data` class with rules). List and export endpoints
  validate through the shared `{Entity}FilterData`. No inline `$request->validate()`.

## 7. Exports

`spatie/simple-excel` (streaming) and `barryvdh/laravel-dompdf`, behind
`Shared\Domain\Ports\ExportPort`. A module ships a `{Entity}ExportTransformer` (`Application/Exports/`
in PROGRESSIVE, `Exports/` in FLAT) and a thin controller. The export uses the **same filters** as the
list and its own `EXPORT_*` permission. Grant that permission only to a role that already holds the
list's `VIEW_ANY_*`: an export reads every row the list does, so anything else leaks data.

## 8. OpenAPI

`dedoc/scramble` generates it. Run `php artisan scramble:export` after changing a controller or DTO
(`module:codegen` does). Never hand-edit the spec.

## 9. Resilience

Timeouts and retry policy are defined in `owasp/STACK.md` §10: every external call has a timeout, and
only operations safe to repeat are retried.

```php
// Read: safe to retry.
Http::timeout(10)->retry(2, 500, throw: false)->get($url);

// Write: no retry unless the provider accepts an idempotency key.
Http::timeout(10)->post($url, $payload);
```

With `throw: false`, check `$response->failed()`. Wrap a flaky dependency in the shared breaker:

```php
$this->breaker->call('provider-name', fn () => $this->request($payload));
// Shared\Infrastructure\Resilience\CircuitBreaker\CircuitBreakerInterface
```

## 10. Package map

| Package                                                                                                  | Role                                                            |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `laravel/fortify`, `laravel/passkeys`, `pragmarx/google2fa-laravel`, `spatie/laravel-one-time-passwords` | auth (Fortify owns that domain)                                 |
| `laravel/sanctum`                                                                                        | API tokens                                                      |
| `laravel/ai`                                                                                             | LLM calls, behind a port. Never add `prism-php/prism` beside it |
| `laravel/telescope`                                                                                      | local diagnostics                                               |
| `spatie/laravel-data`, `spatie/laravel-typescript-transformer`                                           | response shapes and generated types                             |
| `spatie/laravel-permission`, `spatie/laravel-activitylog`, `spatie/laravel-medialibrary`                 | authorization, audit, files                                     |
| `spatie/simple-excel`, `barryvdh/laravel-dompdf`                                                         | exports                                                         |
| `dedoc/scramble`                                                                                         | OpenAPI                                                         |
| `inertiajs/inertia-laravel`                                                                              | frontend bridge                                                 |

## 11. Canonical contracts

Keep these shapes. Use real modules as full examples.

### 11.2 Model

```php
#[Fillable(['name', 'status'])]
final class {Entity} extends Model
{
    use HasFactory, HasUuids, LogsActivity, SoftDeletes;

    protected $hidden = ['id'];

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->logOnly(['name', 'status'])->logOnlyDirty()->dontLogEmptyChanges();
    }
}
```

### 11.3 Data

```php
#[MapOutputName(SnakeCaseMapper::class)]
final class {Entity}Data extends Data
{
    public function __construct(
        public readonly string $uuid,
        public readonly string $displayName,
    ) {}

    public static function fromModel({Entity} $model): self
    {
        return new self($model->uuid, $model->display_name);
    }
}
```

An input DTO also declares `#[MapInputName(SnakeCaseMapper::class)]`. In this repo validation lives in
the `FormRequest`, and the DTO carries already-validated values. Changing a `Data` class requires
`module:codegen`.

### 11.4 Route

```php
Route::get('/{uuid}', ShowController::class)->name('show')->whereUuid('uuid');
```

### 11.8 Action

```php
final class CancelBookingAction      // Modules\Booking\Actions (FLAT) or ...\Application\Actions
{
    public function execute(CancelBookingData $data): Booking
    {
        return DB::transaction(fn (): Booking => /* one aggregate */);
    }
}
```

- One public `execute()`; no interface or command bus.
- A one-step CRUD operation needs no Action (`SKILL-ARCHITECTURE.md` §3).
- No `Request` in, no response out. In PROGRESSIVE, dependencies are ports bound by the provider.

### 11.9 FormRequest

```php
public function authorize(): bool
{
    return $this->user()?->can('CREATE_BOOKINGS') ?? false;
}

/** @return array<string, mixed> */
public function rules(): array
{
    return [
        'service_id' => ['required', 'uuid', 'exists:services,uuid'],
        'starts_at' => ['required', 'date', 'after:now'],
    ];
}
```

- `authorize()` uses the same permission as the route middleware.
- One request per verb. Bulk verbs take `uuids` (`required|array|min:1|max:500`, each `uuid`) through
  `Shared\Application\DTOs\BulkUuidsData`.
- Cap any array validated against the database (`max:50`), or one request runs N queries.
- Business invariants belong in the Action or domain, not in `rules()`.

### 11.10 Pest

```php
uses(TestCase::class, RefreshDatabase::class)->in(__DIR__);

it('redirects guests to login', fn () => get('/bookings')->assertRedirect('/login'));
it('returns 401 to a guest JSON write', fn () => $this->postJson('/bookings', [])->assertUnauthorized());
it('returns 403 without permission', fn () => actingAs(User::factory()->create())->getJson('/bookings')->assertForbidden());
it('returns 422 on invalid input', fn () => actingAs($this->user)->postJson('/bookings', [])->assertStatus(422));
```

Required coverage and the DB-free test for PROGRESSIVE modules: `SKILL-ARCHITECTURE.md` §3, row 15.
