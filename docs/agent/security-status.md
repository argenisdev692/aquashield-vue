# Security status of this project

Dated record, not a rule. The rules are in `.opencode/skills/owasp/`. Re-verify before claiming
compliance.

## Verified green (2026-09-27)

| Control                    | Evidence                                             |
| -------------------------- | ---------------------------------------------------- |
| Argon2id                   | `config/hashing.php`                                 |
| CSRF                       | Inertia + `PreventRequestForgery`                    |
| Login throttle 5/min       | `FortifyServiceProvider`                             |
| OTP and passkeys throttled | `RateLimiter::for('two-factor' / 'passkeys')`        |
| Audit v5 namespaces        | `Models\Concerns\LogsActivity`, `Support\LogOptions` |
| CSP                        | `config/csp.php`, `CSP_ENABLED` default true         |
| Upload re-encode           | `intervention/image`                                 |
| Single LLM bridge          | `laravel/ai` only                                    |

## Auth hardening (2026-11-28)

| Control                                  | Evidence                                                  |
| ---------------------------------------- | --------------------------------------------------------- |
| `emails` queue worker                    | `docker/supervisord.conf`; `composer dev` listens on it   |
| Google sign-in for registered staff only | `GoogleController`: no auto-provisioning, verified e-mail |
| OTP lockout parity                       | `OneTimePasswordLoginController` checks `AccountLockout`  |
| E-mail change re-auth                    | `current_password:web`, audited, old address alerted      |
| Password change revocation               | Sanctum tokens deleted, other sessions evicted            |
| Password reset                           | tokens, passkeys and TOTP revoked; owner alerted          |
| Fortify route throttles                  | `ThrottleAuthRoutes`; OTP per-IP ceiling                  |
| Company domain allowlist                 | `AllowedEmailDomain`, `AUTH_ALLOWED_EMAIL_DOMAINS`        |

## Open backlog (2026-11-28) — not closed

- MFA/passkey not required for `SUPER_ADMIN` / `ADMIN`.
- Password policy 8–15 with no compromised-password check.
- User PII plaintext at rest (deferred by product decision).
- Production HTTP uses `php artisan serve`.
- PostgreSQL `sslmode` defaults to `prefer`.
- `TRUSTED_PROXIES` defaults to `*`.

## Frontend session and delivery (2026-12-05)

| Control                            | Evidence                                                   |
| ---------------------------------- | ---------------------------------------------------------- |
| Idle clock shared by tabs          | `useIdleSession.ts`; failed sign out re-arms it            |
| Polls are not activity             | `EnforceIdleSession::UNATTENDED_ROUTES`, `IdleSessionTest` |
| History dropped on forced sign out | `Inertia::clearHistory()` in both middleware               |
| Guest pages drop client state      | `resources/js/lib/session-teardown.ts`                     |
| Source maps kept, never served     | `privateSourceMaps` in `vite.config.js`, `/sourcemaps`     |

Not verified in a browser: what Back shows after a forced sign out.

## Environment items closed (2026-11-26)

Session encryption and secure cookie resolve `true`; `SESSION_DOMAIN` is `null` on purpose; no
production source maps; `.env.example` documents the production session block (its local values are
`false` for plain HTTP). `APP_DEBUG=true` is correct locally only.

## Checking without reading `.env`

Agent settings deny reading `.env`. Use `php artisan config:show session`, `config:show database`,
`about`, `doctor`. A cached config reflects what production runs. Never ask for `.env` contents.

## Documented deviations

1. CSP is emitted by the custom `SecurityHeaders` middleware; spatie/laravel-csp supplies the nonce
   binding only.
2. Two `laravel/doctor` diagnostics are excluded (`docs/agent/gate.md`).
3. **Lead PII at rest is plaintext** (2026-11-25, review 2027-05-19): search, duplicate detection and
   exports use exact/`LIKE` predicates. Excluded from audit and application logs. See
   `src/Modules/LeadAppointment/ARCHITECTURE.md`.
4. The audit trail snapshots `properties.causer_name` (2026-11-26) so a rename cannot rewrite history.
5. **Contact message PII at rest is plaintext** (2026-12-03, review 2027-05-19), the same product
   decision as leads. No retention period or deletion path exists yet: both are open until that
   review. Excluded from audit and application logs. See `src/Modules/ContactSupport/ARCHITECTURE.md`.
6. **Customer and property PII at rest is plaintext** (2026-12-12, review 2027-05-19): the customer's email
   and phones, and the street address of a property. The partial unique index on the email, the digit
   search over phones and the substring search over addresses need the clear value. Excluded from the
   audit trail (name, occupation and area only) and from application logs; contact fields are served only
   by the customer endpoints, never through a property. No retention period or deletion path exists yet.
   See `src/Modules/Customers/ARCHITECTURE.md`.
7. **W-9 payee data at rest is plaintext except the taxpayer number** (2026-12-12, review 2027-05-19): the legal
   name, business name, address, requester name and address and account numbers on a form, the name written
   by a paper signer, and the signer's name, IP address and browser on a certification. Only `tin` is
   encrypted (`W9Form` cast). Excluded from the audit trail and from application logs; the number never
   leaves the model unmasked. Candidate to encrypt first: `account_numbers`, which no query reads. See
   `src/Modules/TaxDocuments/ARCHITECTURE.md`.
