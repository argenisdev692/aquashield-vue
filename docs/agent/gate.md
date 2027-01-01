# Closing gate — reference and troubleshooting

The rule is in `.opencode/rules/rules.md`. This file explains the steps and the known traps.

## What runs

`npm run module:done` (source of truth: `package.json` and `composer.json`):

1. `npm run fix` — Prettier, then `npm run syn`
2. `npm run types:check` — `vue-tsc --noEmit`
3. `npm run lint` — oxlint
4. `npm run test:unit` — Vitest
5. `npm run build` — Vite production build
6. `composer gate` — `config:clear`, `doctor`, PHPStan L5, `pint --blade --test`,
   `composer audit --no-dev`, Pest

`npm run module:codegen` = `composer codegen` (ide-helper, Pint, `typescript:transform`, Scramble)
followed by `module:done`.

`npm run ci` is the pre-merge pipeline on a clean tree: `verify`, `audit`, `composer codegen:check`,
unit tests, build and `composer gate`. `codegen:check` fails when a `Data` class changed without
regenerating `generated.d.ts`; the type check cannot see that drift.

While iterating: `vendor/bin/pint --dirty` · `composer analyse` ·
`npm run test:module -- {Module}` · `npm run types:watch` · `npm run dev:async`. When to run tests:
`.opencode/rules/rules.md`, "When tests run".

## Reading output

- `laravel/pao` replaces Pest, PHPStan, Rector and `artisan` output with compact JSON when it detects
  an agent. The exit code is the verdict; "no error printed" is not evidence.
- A suite that is entirely skipped passed vacuously. Check the skip count.

## Known traps

- **`NODE_ENV=development` in the shell** makes `vite build` ship development code (larger, with
  devtools). Build with `NODE_ENV` unset or `production`.
- **Compiled Blade views affect CSS size.** `app.css` scans `storage/framework/views`; after running
  tests, `php artisan view:clear` before measuring a bundle.
- **Composer's 900 s process timeout** can cut the Pest step on a busy machine:
  `composer run-script --timeout=0 gate`.
- **ide-helper then Pint.** `ide-helper:models --write` must be followed by `pint`; in the other
  order they rewrite each other forever. `composer codegen` already does this.
- **`laravel/doctor`** runs with two diagnostics excluded (`composer doctor`):
  - `SqliteDatabaseExists` — Windows false positive in v0.1.0 (it joins `base_path()` to an absolute
    path). Never run `doctor --fix` for it: it creates a junk directory.
  - `ComposerAutoloadIsValid` — the `Composer autoload works` check times out on this machine. The
    optimized classmap (54,000+ classes) exceeds the 128M CLI memory limit and the 60 s budget.
    The same command with `php -d memory_limit=-1` exits 0. It is environmental: never change the
    project to satisfy it, and `composer dump-autoload -o` does not fix it.
  - `composer doctor:all` runs everything.
- **PHPStan level 5** is global. Raising it is a dated, reviewed change.
- **oxlint, not ESLint:** TypeScript 7.0 has no programmatic API. `.oxlintrc.json` enables errors
  only, and records why each exclusion exists. Fix a finding or document the exclusion; no warnings.
- **Dependency review:** no `laravel/vet` here. Use the committed lockfiles, `composer audit`, the
  changelog before a major or minor bump, and patch security advisories within 7 days.
- `resources/js/generated/` must exist or the transformer throws.

## Installed but outside the gate

`rector/rector` + `driftingly/rector-laravel` (no config; deliberate use only),
`bacon/bacon-qr-code`, `spatie/laravel-backup`, `spatie/laravel-cookie-consent`,
`spatie/laravel-honeypot`, `resend/resend-laravel`, `laravel/socialite`,
`propaganistas/laravel-phone`, `league/flysystem-aws-s3-v3`. Their rules are the vendor's docs.

## Last gate

The baseline for the next task: read it instead of running the suite. Replace the `Last gate:` line
after every gate run, pass or fail, and commit it with the work it verified. Format: date, base commit,
command, result.

Last gate: 2027-01-01, base 4534dee (+ claim auto-numbering, required cell phone, sign-out confirmation in sidebar and palette, read-only claim number on edit; uncommitted), `npm run module:done` with `NODE_ENV` unset: PASSED (exit 0). Type check, lint, Vitest 994, build, doctor, PHPStan 0 errors, Pint, `composer audit`, Pest 3563 passed, 8 skipped of 3571. The run before it failed on one `ZipArchive::close()` "Permission denied" error in `DocumentTemplateTest`, outside the diff, which did not recur.

The record **covers the current code** only when all of these hold:

1. It says the gate passed.
2. `git log -1 --format=%h -G"^Last gate:" -- docs/agent/gate.md` gives the commit that recorded it.
3. `git diff --stat <commit> -- app src routes database config bootstrap resources tests composer.lock package-lock.json`
   is empty, and `git status --short` lists no untracked file in those paths.

Historical, not a baseline: on 2026-11-29 all steps were green (1170 Pest tests, PHPStan 0 errors).
`phpunit.xml` sets `memory_limit=1G`.
