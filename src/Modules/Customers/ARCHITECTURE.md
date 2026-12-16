# Customers — ARCHITECTURE.md

mode: FLAT

## Why FLAT

Two aggregates, a customer and a property, joined by a typed link. The rules are uniqueness (email, address), one owner
per property and soft delete. Persistence is Eloquent on the project's own database, with no external service and no
state machine.

## One module, not two

A customer has one or two properties, and a property has an owner, co-owners and signers: the relation is many to many
(the legacy schema already modelled it with a role on the pivot). Both halves are read together on nearly every screen,
and a future Claims module needs both. Two modules would force a port in `Shared` just to manage a link nobody else
touches (invariant 7). The UX follows the data: the customer is the entry point, and the properties are added from their
page; `/properties` exists for search, for the picker a claim will need and for the address book.

## Triggers evaluated (1 of 4; FLAT needs fewer than 2)

- [ ] ≥3 models with business rules: `Customer` and `Property` carry rules; `PropertyLink` is a typed pivot with no
      uuid, no route and no lifecycle of its own. Re-evaluate if the link gains states (for example a signature
      workflow).
- [x] Invariants: see the table below
- [ ] Tests that need to swap out persistence or an external service: none; the database is the point
- [ ] Roadmap: extraction to a microservice

## Boundaries

- `Models/Customer.php` and `Models/Property.php` are the aggregates (`customers`, `properties`).
  `Models/PropertyLink.php` is the pivot (`customer_property`, composite key `(customer_id, property_id)`); it exists to
  type `role`. Both sides declare `belongsToMany` and read the role as `$model->link->role`.
- `Queries/CustomerBuilder.php` and `Queries/PropertyBuilder.php` are the only definition of the list, the filters, the
  search and the order. The list, the export and the detail read through them. They also own the audited bulk
  delete/restore and turn a restore that would break a unique index into a 422.
- `Actions/SaveCustomerAction`, `Actions/SavePropertyAction`, `Actions/SetCustomerPropertyRoleAction` and
  `Actions/UnlinkCustomerPropertyAction` are the only write paths. `SavePropertyAction` may link a customer in the same
  transaction by calling `SetCustomerPropertyRoleAction`.
- `Support/PropertyFingerprint.php` is the only definition of "the same property", and `Support/PhoneText.php` of
  what reads as a phone number (the write path and the search share it).
- `Enums/PropertyRole.php` is the only list of roles: `owner`, `co_owner`, `additional_signer`.
- `Http/Controllers/{CustomerController,PropertyController,CustomerPropertyController}` are the Inertia transport;
  `Api/` holds the Sanctum JSON ones. `CustomerExportController` and `PropertyExportController` serve both, from the
  same filter contract as the list.
- The screens are Vue: `resources/js/Pages/{Customers,Properties}` over `resources/js/Modules/Customers`. Their link
  dialogs search `GET /customers/{uuid}/property-options` and `GET /properties/{uuid}/customer-options` (ten rows,
  records already linked left out; `UPDATE_CUSTOMER` plus the `VIEW_ANY_*` of what is listed). A property created
  for a customer returns to the customer.
- The link is written in one place: `PUT|DELETE /customers/{uuid}/properties/{property}`. The property side only reads.
- No Policy: access is by permission, and the data is office-wide by decision (below).
- Migrations, factories and the seeder grants live in the project's `database/` folder (FLAT layout).
- **Cross-module dependency, accepted:** `App\Models\User` (the author, and the inverse `customers()` / `properties()`).
  `Shared\Domain\Enums\Permission` holds the permission names.

## Who sees and changes what

Customers and properties are **office-wide**: whoever holds `VIEW_ANY_CUSTOMER` reads every customer, and every write is
behind its own permission. `created_by_id` records who added a row; it is audit metadata, not ownership, so there is no
owner check and no 403-for-non-owner. This is the decision recorded 2026-12-12; the alternative (rows limited to their
author, with a `MANAGE_ALL` override) was weighed and rejected because a property shared by two customers makes every
query carry a visibility filter, and it hides duplicates from the people who would create them.

| Who                | Holds                                                                  |
| ------------------ | ---------------------------------------------------------------------- |
| SUPER_ADMIN, ADMIN | all nine permissions of each module                                    |
| PUBLIC_ADJUSTER    | `VIEW_ANY`, `VIEW`, `CREATE`, `UPDATE` of both; never delete or export |
| Every other role   | nothing                                                                |

Naming a property on a link needs `VIEW_PROPERTIES` as well as `UPDATE_CUSTOMER`; creating a property for a customer
needs `CREATE_PROPERTIES` and `UPDATE_CUSTOMER`. A customer's page carries the addresses of its properties and a
property's page the names and roles of its customers: holding one `VIEW_*` shows the linked records' summary. A customer's email
and phones are served only by the customer endpoints, never through a property. Grant the two permissions together.

## Rules and where they hold

| Rule                                                                                | Enforced in                                                                 | Tested in                              |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------- |
| A customer has a first name and one way to be reached (email or a phone)            | `CustomerRequest`                                                           | `CustomerCrudTest`                     |
| The email is stored in lower case and is unique among the active customers          | `CustomerRequest`, partial unique index, `SaveCustomerAction`               | `CustomerCrudTest`                     |
| Phones are stored as E.164 (`+1XXXXXXXXXX` for a US number); anything else is a 422 | `CustomerRequest` through `UsPhoneNormalizer` and the `+[1-9]\d{9,14}` rule | `CustomerCrudTest`                     |
| A property is registered once: same street, unit and 5-digit zip                    | `PropertyFingerprint`, partial unique index, `SavePropertyAction`           | `PropertyCrudTest`                     |
| Another unit of the same building is another property                               | `PropertyFingerprint`                                                       | `PropertyCrudTest`                     |
| A state is a USPS code, stored in upper case; the state filter ignores case         | `PropertyRequest`, `PropertyBuilder::listFor()`                             | `PropertyCrudTest`                     |
| A property update may omit the country but never blank it                           | `PropertyRequest`                                                           | `PropertyCrudTest`                     |
| `created_by_id`, `uuid`, `id` and the fingerprint are never read from the payload   | `$fillable`, the actions                                                    | `CustomerCrudTest`, `PropertyCrudTest` |
| One row per customer and property                                                   | primary key `(customer_id, property_id)`                                    | `CustomerPropertyLinkTest`             |
| A property has at most one owner, whatever the co-owners and signers                | `SetCustomerPropertyRoleAction` under a row lock, unique index              | `CustomerPropertyLinkTest`             |
| A deleted customer does not hold the owner place                                    | `SetCustomerPropertyRoleAction::vacateOwner()`                              | `CustomerPropertyLinkTest`             |
| Creating a property and linking its customer commit together                        | `SavePropertyAction` transaction                                            | `PropertyCrudTest`                     |
| Deleting either side keeps the link; a restore brings it back                       | soft deletes, no cascade                                                    | `CustomerPropertyLinkTest`             |
| A deleted record gives its email or address up; its restore may be refused          | partial indexes, `restoreEach()` of both builders                           | `CustomerCrudTest`, `PropertyCrudTest` |
| Lists are one page query plus fixed eager loads                                     | `withListRelations()`                                                       | `CustomerListAndExportTest`            |
| Filters and sorts are allowlisted; the page is capped at 100                        | `*FilterData`                                                               | `CustomerListAndExportTest`            |
| Exports apply the list filters, neutralise formulas and are capped                  | the builders, `SpreadsheetCell`, `ExportLimit`                              | `CustomerListAndExportTest`            |
| The seeded grants are the ones the code checks                                      | `Permission` enum, `RolePermissionSeeder`                                   | `CustomerPermissionGrantsTest`         |
| A change of email, phone, street, unit or coordinates is audited by field name      | `SaveCustomerAction`, `SavePropertyAction`                                  | `CustomerCrudTest`, `PropertyCrudTest` |
| Coordinates are cleared when the address changes and none are sent                  | `SavePropertyAction`                                                        | `PropertyCrudTest`                     |
| A five-digit zip filter also finds its ZIP+4 forms                                  | `PropertyBuilder`                                                           | `PropertyCrudTest`                     |
| A phone number pasted whole is one search term                                      | `CustomerBuilder`, `PhoneText`                                              | `CustomerListAndExportTest`            |
| An export is audited when it starts and again when its last row is written          | the export controllers                                                      | `CustomerListAndExportTest`            |
| A change and its audit entry commit together                                        | transaction in every Action; the audit port and the model log write in it   | review                                 |

## Security and consistency

- Every route is authenticated, throttled and behind a permission. Web adds `verified`, the API adds `account.active`.
  Lists, reads and writes share 60/min; exports 10/min.
- Customer data is personal. Nothing but the uuid crosses HTTP; the numeric ids, `created_by_id` and the address fingerprint
  are hidden on the model and absent from every `Data`.
- Audit: the model log keeps first name, last name and occupation of a customer and city, state, zip and country of a
  property. Email, phones, the street address, the unit and the coordinates are personal contact data and stay out
  (OWASP §9 allowlist). A change to one of them writes `customer.contact_changed` or `property.location_changed` with
  the field names, never the values. Link changes, the replaced owner and exports are explicit events with uuids and
  counts only; an export without its completion entry was cut off.
- Search is a substring match with `%` and `_` escaped, over the first six words only (`SearchPattern::words()`), so a
  150-character term cannot become dozens of predicates. A word of digits is also compared by its digits against the
  phones, and a term that is one whole phone number is searched as its digits.
- Two edits of one record are not versioned: the last one wins. Two requests naming an owner queue on the property row.
- A request validates against the active rows, so a customer deleted between the form and the save is a 422, and a
  customer deleted between validation and the transaction is a 404 with nothing written.

## Database

- `customers`: soft deletes, unique `uuid` (UUIDv7), partial unique `email` where active and not null, indexes for the
  default order and the name order. `created_by_id` is nullable and `SET NULL`: losing the author's account keeps the record.
- `properties`: soft deletes, unique `uuid`, partial unique `fingerprint` where active, indexes for the default order,
  state and city, and zip. `country` defaults to `US`; coordinates are `decimal(10,7)`.
- `customer_property`: composite primary key, index `(property_id, role)`, partial unique `(property_id)` where
  `role = 'owner'`. Both foreign keys cascade on a hard delete only; nothing here hard deletes.
- The three partial unique indexes are written with `DB::statement` (PostgreSQL and SQLite, like `tax_payees`). On MySQL
  they would need another form.
- Public identifiers are UUIDv7. Foreign keys stay numeric and internal, as everywhere in this project.
- Date filters are whole UTC days, both ends included, as a half-open range on `created_at`.

## Accepted debt

- The address fingerprint folds case, punctuation and spaces, not abbreviations: "12 Oak St" and "12 Oak Street" are two
  properties. The address autocomplete returns canonical forms; revisit with a normaliser if manual entry duplicates.
- Substring search cannot use a btree index. Revisit with a PostgreSQL trigram index when the tables pass a few hundred
  thousand rows.
- The properties of this module's audit events are stored but not shown by the ActivityLog screen (the event, the
  author and the record are): `ActivityProperties::forEvent()` fails closed for events it does not list. Add
  `customer.*` and `property.*` arms when that screen should show them.
- A property with no customer is allowed; the Claims module will require an owner when it exists.
- PDF export is rendered in the request and capped at 500 rows, the most that fits the production memory limit. A
  larger one needs a queued job on the `heavy` queue (OWASP STACK §14).
- The screens are not yet checked in a browser or under the production CSP.
- Existing installs keep their role matrix: the seeder grants the adjuster slice on a fresh install only. Grant it on an
  existing one through the AccessControl screen.
- Legacy rows (`customers`, `properties`, `customer_properties` of the 2024 schema) are not imported. The role values
  are `owner`, `co_owner`, `additional_signer` here (`co-owner`, `additional-signer` there).
