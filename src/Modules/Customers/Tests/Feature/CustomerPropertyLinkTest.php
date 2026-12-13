<?php

declare(strict_types=1);

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Customers\Actions\SetCustomerPropertyRoleAction;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Modules\Customers\Models\PropertyLink;
use Modules\Customers\Tests\Support\CustomerFixtures as Fixtures;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);

    $this->admin = Fixtures::user('ADMIN');
    $this->adjuster = Fixtures::user('PUBLIC_ADJUSTER');
    $this->outsider = User::factory()->create();

    $this->maria = Fixtures::customer(['first_name' => 'Maria']);
    $this->luis = Fixtures::customer(['first_name' => 'Luis']);
    $this->house = Fixtures::property(['address' => '12 Oak St', 'city' => 'Miami', 'state' => 'FL', 'zip_code' => '33101']);
    $this->condo = Fixtures::property(['address' => '9 Bay Dr', 'address_2' => 'Unit 4']);

    $this->link = fn (Customer $customer, Property $property, string $role = 'owner') => $this->putJson(
        "/api/customers/{$customer->uuid}/properties/{$property->uuid}",
        ['role' => $role],
    );
});

it('needs a session, the right to update customers and the right to see properties', function (): void {
    $path = "/api/customers/{$this->maria->uuid}/properties/{$this->house->uuid}";

    $this->putJson($path, ['role' => 'owner'])->assertUnauthorized();
    $this->deleteJson($path)->assertUnauthorized();

    $this->actingAs($this->outsider);
    $this->putJson($path, ['role' => 'owner'])->assertForbidden();
    $this->deleteJson($path)->assertForbidden();

    // May update customers, may not see properties: naming one would let them probe the uuids.
    $updater = User::factory()->create();
    $updater->givePermissionTo('UPDATE_CUSTOMER');
    $this->actingAs($updater);
    $this->putJson($path, ['role' => 'owner'])->assertForbidden();

    expect(PropertyLink::query()->count())->toBe(0);
});

it('lets an adjuster link, since it may update customers and see properties', function (): void {
    $this->actingAs($this->adjuster);

    ($this->link)($this->maria, $this->house)->assertOk();
    expect(PropertyLink::query()->count())->toBe(1);
});

it('links a customer to a property and answers with the customer', function (): void {
    $this->actingAs($this->admin);

    ($this->link)($this->maria, $this->house, 'owner')
        ->assertOk()
        ->assertJsonPath('data.uuid', $this->maria->uuid)
        ->assertJsonCount(1, 'data.properties')
        ->assertJsonPath('data.properties.0.uuid', $this->house->uuid)
        ->assertJsonPath('data.properties.0.role', 'owner')
        ->assertJsonPath('data.properties.0.full_address', '12 Oak St, Miami, FL 33101');

    $this->getJson("/api/properties/{$this->house->uuid}")
        ->assertJsonPath('data.customers.0.uuid', $this->maria->uuid)
        ->assertJsonPath('data.customers.0.role', 'owner');
});

it('writes the link without re-reading the customer, which is up to the caller', function (): void {
    DB::enableQueryLog();
    app(SetCustomerPropertyRoleAction::class)->execute($this->admin, $this->maria->uuid, $this->house->uuid, PropertyRole::Owner);
    $queries = collect(DB::getQueryLog())->pluck('query')->implode("\n");
    DB::disableQueryLog();

    expect($queries)->toContain('insert into "customer_property"')
        ->not->toContain('inner join "customer_property"')
        ->and(PropertyLink::query()->count())->toBe(1);
});

it('lets a customer have two properties and a property have several customers', function (): void {
    $this->actingAs($this->admin);

    ($this->link)($this->maria, $this->house, 'owner')->assertOk();
    ($this->link)($this->maria, $this->condo, 'owner')->assertOk()->assertJsonCount(2, 'data.properties');
    ($this->link)($this->luis, $this->house, 'co_owner')->assertOk();

    $signer = Fixtures::customer(['first_name' => 'Ana']);
    ($this->link)($signer, $this->house, 'additional_signer')->assertOk();

    $this->getJson("/api/properties/{$this->house->uuid}")->assertJsonCount(3, 'data.customers');
    $this->getJson("/api/customers?property={$this->house->uuid}")->assertJsonPath('total', 3);
});

it('changes the role when the link exists and repeating it changes nothing', function (): void {
    $this->actingAs($this->admin);
    ($this->link)($this->maria, $this->house, 'co_owner')->assertOk();

    ($this->link)($this->maria, $this->house, 'co_owner')->assertOk();
    expect(Activity::query()->where('event', 'customer.property_role_changed')->count())->toBe(0);

    ($this->link)($this->maria, $this->house, 'owner')->assertOk()->assertJsonPath('data.properties.0.role', 'owner');

    expect(PropertyLink::query()->count())->toBe(1);
    $entry = Activity::query()->where('event', 'customer.property_role_changed')->sole();
    expect($entry->getProperty('previous_role'))->toBe('co_owner')->and($entry->getProperty('role'))->toBe('owner');
});

it('refuses a second owner on a property with 422', function (): void {
    $this->actingAs($this->admin);
    ($this->link)($this->maria, $this->house, 'owner')->assertOk();

    ($this->link)($this->luis, $this->house, 'owner')->assertStatus(422)->assertJsonValidationErrors(['role']);
    ($this->link)($this->luis, $this->house, 'co_owner')->assertOk();
    // Promoting the co-owner is the same conflict: demote the owner first.
    ($this->link)($this->luis, $this->house, 'owner')->assertStatus(422);

    expect(PropertyLink::query()->where('role', 'owner')->count())->toBe(1);
});

it('lets the owner be replaced once the owner is deleted, and drops the stale link', function (): void {
    $this->actingAs($this->admin);
    ($this->link)($this->maria, $this->house, 'owner')->assertOk();
    $this->maria->delete();

    ($this->link)($this->luis, $this->house, 'owner')->assertOk();

    expect(PropertyLink::query()->where('property_id', $this->house->id)->pluck('customer_id')->all())->toBe([$this->luis->id])
        ->and(Activity::query()->where('event', 'property.deleted_owner_replaced')->sole()->getProperty('previous_owner'))->toBe($this->maria->uuid);
});

it('lets the database itself hold the one-owner rule', function (): void {
    Fixtures::link($this->maria, $this->house, PropertyRole::Owner);

    expect(fn () => Fixtures::link($this->luis, $this->house, PropertyRole::Owner))
        ->toThrow(UniqueConstraintViolationException::class);
    // One row per pair.
    expect(fn () => Fixtures::link($this->maria, $this->house, PropertyRole::CoOwner))
        ->toThrow(UniqueConstraintViolationException::class);
});

it('answers 422 for an unknown role and 404 for an unknown or deleted customer or property', function (): void {
    $this->actingAs($this->admin);

    ($this->link)($this->maria, $this->house, 'tenant')->assertStatus(422)->assertJsonValidationErrors(['role']);
    $this->putJson("/api/customers/{$this->maria->uuid}/properties/{$this->house->uuid}", [])->assertStatus(422);

    $unknown = '0198f000-0000-7000-8000-000000000000';
    $this->putJson("/api/customers/{$unknown}/properties/{$this->house->uuid}", ['role' => 'owner'])->assertNotFound();
    $this->putJson("/api/customers/{$this->maria->uuid}/properties/{$unknown}", ['role' => 'owner'])->assertNotFound();

    $this->condo->delete();
    ($this->link)($this->maria, $this->condo)->assertNotFound();
    $this->luis->delete();
    ($this->link)($this->luis, $this->house)->assertNotFound();

    expect(PropertyLink::query()->count())->toBe(0);
});

it('unlinks without deleting either side, and answers 404 for a link that does not exist', function (): void {
    $this->actingAs($this->admin);
    ($this->link)($this->maria, $this->house)->assertOk();

    $this->deleteJson("/api/customers/{$this->maria->uuid}/properties/{$this->house->uuid}")
        ->assertOk()
        ->assertJsonCount(0, 'data.properties');
    $this->deleteJson("/api/customers/{$this->maria->uuid}/properties/{$this->house->uuid}")->assertNotFound();
    $this->deleteJson("/api/customers/{$this->luis->uuid}/properties/{$this->house->uuid}")->assertNotFound();

    expect(Customer::query()->count())->toBe(2)->and(Property::query()->count())->toBe(2);
    // The owner place is free again.
    ($this->link)($this->luis, $this->house, 'owner')->assertOk();
});

it('keeps a link through a soft delete and brings it back with the restore', function (): void {
    Fixtures::link($this->maria, $this->house);
    $this->actingAs($this->admin);

    $this->deleteJson("/api/properties/{$this->house->uuid}")->assertNoContent();
    // Out of sight while deleted.
    $this->getJson("/api/customers/{$this->maria->uuid}")->assertJsonCount(0, 'data.properties');
    expect(PropertyLink::query()->count())->toBe(1);

    $this->postJson("/api/properties/{$this->house->uuid}/restore")->assertOk();
    $this->getJson("/api/customers/{$this->maria->uuid}")->assertJsonCount(1, 'data.properties');

    $this->deleteJson("/api/customers/{$this->maria->uuid}")->assertNoContent();
    $this->getJson("/api/properties/{$this->house->uuid}")->assertJsonCount(0, 'data.customers');
    $this->postJson("/api/customers/{$this->maria->uuid}/restore")->assertOk()->assertJsonPath('data.properties.0.role', 'owner');
});

it('audits who linked, changed and unlinked what, without the address or the contact', function (): void {
    $this->actingAs($this->admin);
    ($this->link)($this->maria, $this->house, 'co_owner')->assertOk();
    $this->deleteJson("/api/customers/{$this->maria->uuid}/properties/{$this->house->uuid}")->assertOk();

    $linked = Activity::query()->where('event', 'customer.property_linked')->sole();
    $unlinked = Activity::query()->where('event', 'customer.property_unlinked')->sole();

    expect($linked->getProperty('property'))->toBe($this->house->uuid)
        ->and($linked->getProperty('role'))->toBe('co_owner')
        ->and($linked->causer_id)->toBe($this->admin->id)
        ->and($linked->log_name)->toBe('customers')
        ->and($unlinked->getProperty('property'))->toBe($this->house->uuid)
        ->and(json_encode($linked->properties))->not->toContain('Oak', $this->maria->email);
});

it('links through the web with a redirect and a status', function (): void {
    $this->actingAs($this->admin);

    $this->put("/customers/{$this->maria->uuid}/properties/{$this->house->uuid}", ['role' => 'owner'])
        ->assertSessionHas('status', 'Property linked.');
    $this->delete("/customers/{$this->maria->uuid}/properties/{$this->house->uuid}")
        ->assertSessionHas('status', 'Property unlinked.');

    $this->put("/customers/{$this->maria->uuid}/properties/{$this->house->uuid}", ['role' => 'tenant'])
        ->assertSessionHasErrors(['role']);
});
