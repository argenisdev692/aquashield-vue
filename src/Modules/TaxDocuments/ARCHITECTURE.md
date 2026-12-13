# TaxDocuments

mode: FLAT

Federal tax forms of AquaShield, individuals and vendors. Separate from `DocumentTemplates`: a W-9 is a tax record
with its own number, history and access rules, not a contract template.

Triggers (2 are needed for PROGRESSIVE): invariants, yes (closed forms are immutable, one draft and one signed form
per payee). Models with rules, yes: `TaxPayee` (linked to what its kind says), `W9Form` (status moves, frozen once closed)
and `W9Certification` (append-only), so 3 of 3. Substituted persistence or service, no (tests fake the disk, not a port).
Extraction, no.

That is two triggers, which the rule counts as PROGRESSIVE. It stays FLAT on purpose (decided 2026-12-12, review
2027-05-19): the invariants are held by the database (partial unique indexes and triggers) and proved against the real
database, so a `Domain/` of plain classes would carry no rule that a test could fail on if it moved (the no-lock rule), and
every change would touch more files. Promote it if a second implementation of the PDF or storage port appears, or the module is
to be extracted.

## Model

- `TaxPayee`: `company` (linked to `company_data`, only one), `individual` (optionally linked to a user) or
  `vendor` (stands alone). It cannot be deleted while it has forms.
- `W9Form`: one row per version of Form W-9 Rev. March 2024. `draft → signed → superseded`, or `draft → rejected`.
  Only a draft can be edited or deleted. A correction is a new version. A version number is given once:
  `tax_payees.last_w9_version` keeps the highest, so a deleted draft's number is not given again.

## Security

- `tin` is encrypted with the application key and is never serialised, logged or put in the audit trail. Screens use
  `maskedTin()`. **Losing `APP_KEY` loses every stored number**; rotate it with `APP_PREVIOUS_KEYS`.
- `W9FormPolicy`: `viewTaxId` needs `VIEW_TAX_ID_TAX_DOCUMENT`. `download` needs `DOWNLOAD_TAX_DOCUMENT`, plus
  `viewTaxId` for any payee other than the company. The seeder gives `ADMIN` neither `VIEW_TAX_ID` nor the vendor
  downloads that follow from it.
- **Signing on screen is the company certifying under penalties of perjury.** It needs `SIGN_TAX_DOCUMENT`, which the
  seeder gives only to `SUPER_ADMIN`, and the company payee. No role may do it for a vendor or an individual:
  the policy and `SignW9Action` both refuse. The signer's name is the account's, never typed.
- Signing also needs two things from the signer. The password of the account (`current_password`, checked against the guard
  that authenticated the request, so a session and a personal access token both work): a stolen session is not enough to
  certify. And the `fingerprint` of the draft that was on screen (`W9Form::fingerprint()`, in `W9FormData` for a draft only):
  a draft edited since, for example by an `ADMIN` who cannot see the number, is refused with a 422 instead of being signed
  unseen. A paper scan has neither: its filer certifies nothing.
  The password is tried at most five times a minute for each user (`w9-sign`, `TaxDocumentsServiceProvider`), the same as a
  password confirmation; the scan upload keeps its own 10 a minute.
- The signer reads `GET /api/w9-forms/{uuid}/certification` and sends its `sha256` back. `w9_certifications` keeps
  who, when, IP address, user agent, the exact wording and the hashes of the blank and signed forms. Rows are never
  updated or deleted. The address and browser stay out of the activity log.
- A scan is a paper signature by its payee. Filing it records who filed it and certifies nothing for that user.
- The guards are model events, partial unique indexes and, because a query-builder write skips events, database triggers
  (`2026_12_11_120000_make_w9_records_immutable`): a certification is append-only, a form that has left draft keeps every
  column but `status`, `superseded_at`, `verified_*` and `updated_at`, only a draft is deleted, and status moves only
  `draft → signed | rejected` and `signed → superseded`. The one exception is `created_by`, which may become `NULL` when its
  user is deleted (`2026_12_12_110000_let_closed_w9_forms_forget_their_creator`) and never anything else. Writes still go through the models. The SQLite triggers run in every
  test run; the PostgreSQL ones (production) only in the PostgreSQL job.
- Personal data at rest is plaintext except `tin`: names, address, account numbers, and a certification's signer name, IP
  address and browser. A recorded deviation (`docs/agent/security-status.md`, no. 7).
- A refused form is flashed back to the screen as old input, so `bootstrap/app.php` keeps `tin` and `signature_image` out of it.
- The events only see the instance in memory. Every write to a draft therefore reads it again with
  `W9Form::lockDraft()` inside a transaction.
- The model's log names no personal data, so `w9_draft_updated` and `tax_payee_renamed` record which fields changed,
  never their values.

## Web and API

- The screens are Inertia pages over `Routes/web.php` (`/tax-payees`, `/w9-forms/{uuid}`), served by `Http/Controllers/TaxPayeeController`
  and `W9FormController`. They hold no rule: each write is the action the API calls, and the policy decides each request. The pages
  receive `W9FormAbilitiesData` (the policy's answers) to show or hide a control, and the certification wording only when the user
  may sign. A new draft is created from the payee screen as a copy of the signed form; the number is never sent to the browser, so an
  edit either leaves it or replaces it. `W9WebTest` covers 401, 403, 422 and the flows. The screens are
  `resources/js/Pages/TaxPayees` and `Pages/W9Forms` (the components only the form pages use sit in
  `Pages/W9Forms/components`); the payee dialog, schemas, labels and the PDF download composable are in
  `resources/js/Modules/TaxDocuments`.
- Each screen receives only what it shows. A form screen gets its own form and the payee as `TaxPayeeRefData`; the payee
  screen gets `TaxPayeeHistoryData`, whose rows (`W9FormVersionData`) say which version, its state and who signed it, and
  none of what is written on it. The page props are kept in the browser's history, so a screen never carries another form's
  address or number. `W9WebTest` holds that.
- The PDF is fetched by the page (`useW9Download`), not navigated to: a refusal, or the official form being missing (503),
  is a message on the page the user is on. The form page also receives `today` in the company's zone, the latest day a
  paper signature may carry, as the server checks it.
- Filing a scan is confirmed before it is sent, because it freezes the draft and replaces the form in force. Signing on
  screen is confirmed by the certification and the password, and asks for the acceptance again whenever the draft or the
  wording on screen changes after a refusal.
- `TaxPayee::matching()` is the one definition of the list filters, for the API and the screen. Both answer with
  `TaxPayeeCollectionData`, whose rows are `TaxPayeeSummaryData` (`W9Form::SUMMARY_COLUMNS`): a list says which form is in
  force, not its names, address or number. The full `TaxPayeeData` is for one payee.

## API and PDF

- `/api/tax-payees` (list, create, show with history, rename, new draft) and `/api/w9-forms/{uuid}` (show, edit and
  delete a draft, `certification`, `sign`, `signed-copy`, `pdf`).
- `Templates/w9-2024-03.html` is the official form with variables; `Support/W9Template` is the only place a record is
  put into it, and the shared `HtmlPdfPort` renders it. A test checks the two list the same variables. A new IRS
  revision is a new file and a new `form_revision`.
- **The form carries legal wording.** It is read from the private bucket (`tax-documents/w9-2024-03.html`), and
  printed only when its SHA-256 equals `W9Template::APPROVED_SHA256`. A missing or different copy prints nothing:
  preview and on-screen signing fail until it is put back (`W9TemplateSeeder`). The file in the repository is the
  reviewed reference. Changing the form means changing it, that hash and, for the certification,
  `W9CertificationWording` in one reviewed commit, then replacing the copy in the bucket. The failure is a
  `W9TemplateUnavailable`: reported as usual, shown to the user as a 503 (or an error on the form) that says to ask an
  administrator to restore it.
- `pdf` returns the stored signed copy, or a preview of the draft. It is audited and sent with `no-store`.
- **Cost, measured 2026-12-12 on the dev machine.** Rendering the form takes about 0.9 s as a preview and 1.4 to 2 s with a
  signature; the check of a signature image takes 4 ms for a normal pad and 0.3 s for the largest one accepted. Memory is the
  constraint, not time: one signed render peaks at 92 MB, of which 47 MB is the framework, and fails under a 96 MB limit.
  A scan is read whole to be encrypted and again to be handed back, about 7.6 MB for each MB of file, so it is capped at 5 MB
  (`UploadSignedW9Request::MAX_SCAN_KILOBYTES`); at the former 10 MB it peaked at 117 MB of a 128 MB limit before the request's own
  overhead. Keep `memory_limit` at 128 MB or more wherever this module runs.
- Signing is either on screen (`signature_image` and the certification) or a scan of a paper-signed form. The image
  must be a real PNG or JPEG with visible ink. The document is rendered and stored before any row is locked; the
  transaction then refuses it if the draft changed, supersedes the previous signed version and freezes.
- Instants are stored in UTC. The date printed on a form, and `signed_on` in the API, are in the zone of
  `config/tax-documents.php`.

## Tests

SQLite has no row locks. `W9PostgresConcurrencyTest` proves them with two PostgreSQL connections in two processes; it is
skipped on SQLite and runs with `composer test:pgsql` and in the PostgreSQL CI job. `W9ImmutabilityTest` writes around the
models with the query builder and expects the database to refuse; it runs on whichever driver the suite uses, so the
PostgreSQL triggers are proved only by that job.

## Not built yet

Linking an individual payee to a user account from the screen: the API takes `user_uuid`, the dialog does not send it
(it needs a user picker, and nothing needs it yet). Cancelling a scan upload in progress: the dialog shows progress and
cannot be dismissed meanwhile.

A link for vendors to fill and sign their own form (until then `ADMIN` can create a vendor draft but cannot
sign or download it), and review (`rejected`, `verified_at`).

## Where files live

The `r2_private` disk (`R2_PRIVATE_BUCKET`), reached through `Shared\Domain\Ports\PrivateStoragePort`. Public access
on that bucket must stay off. The app refuses to use the public bucket in its place.
