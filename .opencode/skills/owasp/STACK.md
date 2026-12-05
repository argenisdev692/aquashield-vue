---
name: owasp-stack
description: Stack bindings for the OWASP baseline — PHP 8.6 · Laravel 13 · Vue 3.5 (target) · Inertia v3 · Spatie · R2. Load alongside owasp/SKILL.md on any backend/frontend task of THIS project. Not portable.
---

# OWASP Stack Bindings — this project (not portable)

> Companion to `owasp/SKILL.md` (the portable enterprise core). Everything here
> is stack-specific: package names, snippets, env keys, verified state. When the
> stack upgrades, update THIS file — the core stays untouched.
>
> Versions: `rules.md`. The frontend is Vue (shadcn-vue, Pinia Colada).

---

## §1 — Backend: auth middleware + Spatie Permission 8.x

```php
// bootstrap/app.php
$middleware->alias([
    'role'               => \Spatie\Permission\Middleware\RoleMiddleware::class,
    'permission'         => \Spatie\Permission\Middleware\PermissionMiddleware::class,
    'role_or_permission' => \Spatie\Permission\Middleware\RoleOrPermissionMiddleware::class,
]);
```

- Deny by default: every route guarded by `auth` unless explicitly public.
- `Route::middleware('permission:VIEW_USERS')` or Policies with `Gate::authorize()`.
- UUID params: `->whereUuid('uuid')` — never raw `id`. Vendor-owned tables follow the public-uuid
  recipe in `backend-php/SKILL-ARCHITECTURE.md` §11 (keep the vendor key, add a `uuid` column).
- User model carries `HasRoles` (`->assignRole()`, `->can()`).
- Response/input shaping: Spatie `Data` DTOs with `#[MapOutputName(SnakeCaseMapper::class)]` (allowlist). Never `->toArray()` on a raw model.
- **Exception — Laravel 13 `JsonApiResource`**: for a _public, spec-compliant third-party API_, `Illuminate\Http\Resources\JsonApi\JsonApiResource` (`make:resource X --json-api`) is correct. A classic `JsonResource` for an endpoint the frontend consumes is a FAIL (bypasses `typescript:transform`).
- **Frontend**: render capabilities from the server props (`canCreate`, `canUpdate`, `canDelete`,
  `authPermissions`); authorization is by **`permissions`**, never roles. A hidden control is a
  courtesy, never control.

## §2 — Sessions, CSRF, hashing, throttle

- Web (primary) → Laravel sessions + Inertia. CSRF via `PreventRequestForgery` (Laravel 13 name; `VerifyCsrfToken` kept only as deprecated subclass) — token + `Sec-Fetch-Site` origin check.
- API (secondary, mobile/external) → Sanctum personal access tokens. **Opaque hashes, NOT JWT** — annotations must NOT claim `bearerFormat="JWT"`.
- Hashing: `argon2id` in `config/hashing.php` (deliberately published — skeleton default is bcrypt).
- `RateLimiter::for('login', …)` 5/min per IP+email (`FortifyServiceProvider`); `two-factor` + `passkeys` limiters too. The Fortify-owned password-confirm/change/reset/profile routes are limited by route name in `App\Http\Middleware\ThrottleAuthRoutes` (5/min for password checks/reset requests, 10/min for profile/passkey-delete/reset submission); `otp-send` also has a 10/min per-IP ceiling.
- Production session env: `SESSION_DRIVER=database`, `SESSION_LIFETIME=120`, `SESSION_ENCRYPT=true`, `SESSION_SECURE_COOKIE=true`, `SESSION_HTTP_ONLY=true`, `SESSION_SAME_SITE=lax`, `SESSION_DOMAIN=null`, `SESSION_COOKIE=__Host-{app}_session`. The `__Host-` prefix is rejected by browsers unless the cookie is `Secure`, `Path=/` and has **no** `Domain` attribute — that is the hardening, and it is why `SESSION_DOMAIN` must stay `null` in production.
- Login: `$request->session()->regenerate()`. Logout: `Auth::logout()` + `invalidate()` + `regenerateToken()`. Frontend logout: `useLogout` (`lib/auth.ts`) drops client state (`lib/session-teardown.ts`), clears Inertia history and posts `/logout`.
- Idle timeout: `EnforceIdleSession` (warn after 5 min, 60 s grace). Background polls are listed in `UNATTENDED_ROUTES` so they do not count as activity. Tabs share the activity clock. A server-ended session calls `Inertia::clearHistory()`.

## §3 — Validation, mass assignment, output

- Every input is validated by a `FormRequest` (the repo convention) or a Spatie `Data` class with rules. Never `request()->all()` into `Model::create()`.
- Every model declares `$fillable` (or `#[Fillable]`). Never `$guarded = []`.
- Eloquent everywhere; `DB::raw()`/`whereRaw()` only with bindings.
- Shell: forbidden (use `Process` with arg arrays if ever unavoidable). No `file_get_contents($userInput)` — `Storage` API only.
- Templates escape text. `v-html` is forbidden on user input (server sanitize first). No `eval()` / `new Function(string)`.
- Client validation: `useZodForm` (`lib/forms.ts`) + Zod v4 — the backend `Data` DTO stays authoritative. No second form library.

## §4 — Secrets, encryption, cookies

- `APP_URL=https://…` and `URL::forceScheme('https')` in production (`AppServiceProvider`); HSTS via SecurityHeaders (§5).
- `Crypt::encryptString()` for at-rest sensitive fields.
- Secrets via `.env` + placeholders in `.env.example` only; CI/prod from the platform secret store.
- Audit: Spatie `LogsActivity` (`Spatie\Activitylog\Models\Concerns\LogsActivity` + `Spatie\Activitylog\Support\LogOptions` — the v4 namespaces fatal) with explicit `logOnly([...])` + `logOnlyDirty()` + `dontLogEmptyChanges()`. Never `logAll()`, never secrets/PII.

## §5 — Headers, CSP, CORS, build

- `SecurityHeaders` middleware (`Shared\Infrastructure\Http\Middleware\`) is **prepended** ahead of Inertia in `bootstrap/app.php`: OWASP headers + nonce-based CSP + per-request Vite nonce sync. Single owner — never duplicate the sync.
- TLS-terminating proxies (Railway): `$middleware->trustProxies(at: env('TRUSTED_PROXIES'))` in `bootstrap/app.php` makes `X-Forwarded-Proto: https` authoritative, so `@vite`/`asset()`/font preloads emit HTTPS URLs. Without it the page loads over HTTPS but references `http://` assets (mixed content + CSP `'self'` blocks them). `TRUSTED_PROXIES` must list the edge CIDRs in production: `*` lets a client-supplied `X-Forwarded-For` rotate IP-keyed throttles, and the app refuses to boot with `*` when `APP_ENV` is production (§17).
- CSP nonce: spatie/laravel-csp v3 exposes **only** the `@cspNonce` Blade directive and the `csp-nonce` container binding — there is **NO `csp_nonce()` helper**. Never re-bind `csp-nonce` (shadow splits header/view nonces). `style-src` uses the CSP3 split (`style-src-elem`/`style-src-attr`) because UI-primitive portals (Reka UI) can carry inline style attributes and the theme boot script is inline; scoped relaxations exist ONLY for Scramble docs UI and Horizon/Telescope dashboards (gated pages).
- CORS: `config/cors.php` **must stay published**: without it the framework default allows every origin (`*`) on `api/*`. The allowlist is the company website (`CORS_ALLOWED_ORIGINS` replaces it) plus `APP_URL`; never `*`. Wildcard subdomains go through `allowed_origins_patterns` regex. CORS only restricts browsers: it is not an abuse control. Covered by `tests/Feature/CorsPolicyTest.php`.
- Single header/CSP emitter is the Shared middleware; `bepsvpt/secure-headers` was removed (it was never registered, and a second CSP would intersect with this one).
- Vite prod: minified, hidden source maps moved to `sourcemaps/` (outside the web root, git-ignored, never served) so production error reports can be resolved; only `VITE_*` keys exposed — never secrets. Do not add a `VITE_*` key for a credential; there is no exempt licence key in this stack.

## §6 — Supply chain

- `composer.lock` + `package-lock.json` committed. CI: `composer audit --no-dev` (wired into `composer check`) + `npm audit --omit=dev` on every PR.
- Pin majors; changelog before upgrades; security patches ≤7 days.
- Dependency review: `composer.lock` committed; `composer audit --no-dev` runs in `composer check`; read the changelog before any major/minor bump. `laravel/vet` is not installed in this project.
- No unknown-maintainer packages without verification.

## §8 — Uploads, signed URLs, webhooks

- Validate MIME + size + extension; re-encode images (`intervention/image`), MIME+`finfo` PDFs.
- Public marketing imagery (for example blog-category covers) may use public visibility and permanent URLs only when the owning module explicitly classifies it as public content. Private user uploads remain on the private disk with signed delivery.
- Signed TTL by sensitivity: PII 5 min · standard private 15 min · heavy exports 30 min. `Storage::disk('r2')->temporaryUrl(…)` only — never raw bucket URLs.
- Webhooks: HMAC verify every callback.

## §9 — Logging & alerting

- Monolog `JsonFormatter`; OpenTelemetry where topology justifies.
- Spatie Activitylog on every mutating aggregate (§4 namespaces).
- Alerts: login bursts, permission escalations, 5xx spikes, R2 4xx, queue failures.

## §10 — Timeouts, retries, concurrency, client errors

- **Every external call sets a timeout** (about 10 s by default; longer for media and uploads, from config).
- **Retry only what is safe to repeat:** reads, or writes that carry an idempotency key. Never retry a plain `POST`.
- Shared writes: `DB::transaction()` + `lockForUpdate()` or optimistic versioning.
- Domain exceptions per module (`Domain/Exceptions/`), mapped to HTTP codes centrally.
- Frontend: Inertia router error handling wired once at the app boundary; action failures surface as actionable inline errors (or one toast system if one is ever added), never the raw exception.

## §11–§13 — Object / property / function authz

- `findByUuid` → load → verify `tenant_id`/`user_id`/`owner_id` → 403 on mismatch. Policies colocated in the owning module; Spatie permissions for capabilities.
- Tests: every show/update/delete has a **401 (unauthenticated)**, **403 (authenticated, not the owner)** and **422 (invalid input)** case. `scripts/module-make.mjs` emits all three for a `userOwned` module — that is the generator's contract, verified 2026-09-28, and a module written by hand must write them by hand.
- A `userOwned: false` module has no owner to 403 against, so the generator emits 401 + 422 only. That is correct **only** when the entity is genuinely global; a shared-but-restricted entity needs a real policy and a hand-written 403.
- Admin routes under `permission:*` groups, separate route files for web vs api. Sidebar renders by permission from ONE source (`Shared` permission enum), 1:1 with backend.

## §14 — Throttles, pagination, queues, client discipline

- `login`/`register` 5/min · `auth`/`api` 60/min · `export` 10/min.
- Pagination mandatory: default 15, cap 100.
- Upload caps per use case (e.g. 5 MB invoices, 20 MB classroom material).
- Queues: `default` (fast) vs `heavy` (exports) with separate workers + `--max-time=120`.
- Client: `staleTime` 2 min on list queries; 300 ms debounce on search; disabled submit state (no double-submit). Clear the server-state cache on logout (see §2).

## §15 — Outbound HTTP, R2

- Allowlist before any `Http::get($userUrl)`; DNS-validate private ranges (§1 list).
- Validate third-party responses (schema via Spatie Data + status + content-type).
- R2 only via `Storage::disk('r2')`; signed URLs only.

## §15.5 — Hardening snippets (Laravel 13, verified)

Session environment: the production block in §2 (`SESSION_DOMAIN` stays `null`), plus `SESSION_EXPIRE_ON_CLOSE=false`.
UUID binding: `Route::get('/users/{user:uuid}', …)->whereUuid('user')->middleware(['auth', 'permission:VIEW_USERS'])`.
Signed routes: `URL::signedRoute(...)` / `temporarySignedRoute(..., now()->addMinutes(15), …)` + `signed` middleware.
Signed-link landing pages: validate the signature BEFORE rendering any subject PII. A `GET` that
shows name/email and only reports an invalid signature in a message is an unauthenticated identity
oracle — the public activation page returns `user: null` until the state is `ready`.
Throttle limits: §14.
IDOR: Policy `view()` checks tenant scope + `Gate::authorize('view', $order)` in controller.
Honeypot: `spatie/laravel-honeypot` `ProtectAgainstSpam` + hidden field in the form.
Double validation: Zod schema (`Modules/{ctx}/schemas/`) + server validation (server wins).
Upload: validate → `store(..., ['disk' => 'r2'])` → re-encode → `temporaryUrl(..., +15 min)`.
OTP: `spatie/laravel-one-time-passwords` for confirmations/MFA.

## §16 — LLM gateway (laravel/ai v1)

One `AiClientInterface` implementation enforces: PII redaction, per-user rate limit, timeout, circuit breaker, audit entry. Never call a provider SDK from a controller/action. `laravel/ai` wraps Prism itself — `prism-php/prism` alongside it is banned (two bridges, one call). Pin model versions; treat output as untrusted (§16 core table applies unchanged).

## §17 — This project's verified state

Dated evidence, the open security backlog and documented deviations are in
`docs/agent/security-status.md`. Read it before claiming compliance. The closing gate is in `rules.md`.
