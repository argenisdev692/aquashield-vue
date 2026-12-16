<?php

declare(strict_types=1);

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Modules\Customers\Actions\SavePropertyAction;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Property;
use Modules\Customers\Support\PropertyFingerprint;
use Modules\Customers\Tests\Support\CustomerFixtures as Fixtures;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);

    $this->admin = Fixtures::user('ADMIN');
    $this->adjuster = Fixtures::user('PUBLIC_ADJUSTER');
    // Authenticated, but with no role: holds no property permission at all.
    $this->outsider = User::factory()->create();
});

it('sends a guest to the login on the web and answers 401 on the API', function (): void {
    $property = Fixtures::property();

    $this->get('/properties')->assertRedirect('/login');
    $this->getJson('/api/properties')->assertUnauthorized();
    $this->postJson('/api/properties', Fixtures::propertyPayload())->assertUnauthorized();
    $this->getJson("/api/properties/{$property->uuid}")->assertUnauthorized();
    $this->putJson("/api/properties/{$property->uuid}", Fixtures::propertyPayload())->assertUnauthorized();
    $this->deleteJson("/api/properties/{$property->uuid}")->assertUnauthorized();
    $this->postJson('/api/properties/bulk-delete', ['uuids' => [$property->uuid]])->assertUnauthorized();
});

it('answers 403 to a user without the permission, on every verb', function (): void {
    $uuid = Fixtures::property()->uuid;
    $this->actingAs($this->outsider);

    // Web first: an API request leaves sanctum as the default guard for the rest of the test.
    $this->get('/properties')->assertForbidden();
    $this->get('/properties/create')->assertForbidden();
    $this->get("/properties/{$uuid}")->assertForbidden();
    $this->get("/properties/{$uuid}/edit")->assertForbidden();
    $this->get('/properties/export/csv')->assertForbidden();

    $this->getJson('/api/properties')->assertForbidden();
    $this->postJson('/api/properties', Fixtures::propertyPayload())->assertForbidden();
    $this->getJson("/api/properties/{$uuid}")->assertForbidden();
    $this->putJson("/api/properties/{$uuid}", Fixtures::propertyPayload())->assertForbidden();
    $this->deleteJson("/api/properties/{$uuid}")->assertForbidden();
    $this->postJson("/api/properties/{$uuid}/restore")->assertForbidden();
    $this->postJson('/api/properties/bulk-delete', ['uuids' => [$uuid]])->assertForbidden();
    $this->postJson('/api/properties/bulk-restore', ['uuids' => [$uuid]])->assertForbidden();

    expect(Property::query()->count())->toBe(1);
});

it('lets an adjuster read, create and update but not delete, restore, bulk or export', function (): void {
    $property = Fixtures::property();
    $this->actingAs($this->adjuster);

    $this->getJson('/api/properties')->assertOk();
    $this->getJson("/api/properties/{$property->uuid}")->assertOk();
    $this->postJson('/api/properties', Fixtures::propertyPayload())->assertCreated();
    $this->putJson("/api/properties/{$property->uuid}", Fixtures::propertyPayload(['address' => '99 Pine Road']))->assertOk();

    $this->deleteJson("/api/properties/{$property->uuid}")->assertForbidden();
    $this->postJson("/api/properties/{$property->uuid}/restore")->assertForbidden();
    $this->postJson('/api/properties/bulk-delete', ['uuids' => [$property->uuid]])->assertForbidden();
    $this->getJson('/api/properties/export/csv')->assertForbidden();
});

it('answers 422 with a message per rule on create', function (): void {
    $this->actingAs($this->admin);

    $this->postJson('/api/properties', [])->assertStatus(422)->assertJsonValidationErrors(['address', 'city', 'state', 'zip_code']);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['zip_code' => '3310']))->assertStatus(422)->assertJsonValidationErrors(['zip_code']);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['zip_code' => '33101-1234']))->assertCreated();

    // Coordinates come as a pair, inside the globe.
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '1 A St', 'latitude' => 25.77]))->assertStatus(422)->assertJsonValidationErrors(['longitude']);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '2 A St', 'latitude' => 95, 'longitude' => 10]))->assertStatus(422)->assertJsonValidationErrors(['latitude']);

    // Linking needs both halves, and a customer that exists.
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '3 A St', 'customer_uuid' => Fixtures::customer()->uuid]))->assertStatus(422)->assertJsonValidationErrors(['role']);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '4 A St', 'customer_uuid' => '0198f000-0000-7000-8000-000000000000', 'role' => 'owner']))->assertStatus(422)->assertJsonValidationErrors(['customer_uuid']);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '5 A St', 'customer_uuid' => Fixtures::customer()->uuid, 'role' => 'tenant']))->assertStatus(422)->assertJsonValidationErrors(['role']);
});

it('creates a property in the US by default, with the author taken from the session', function (): void {
    $this->actingAs($this->adjuster);

    $response = $this->postJson('/api/properties', Fixtures::propertyPayload([
        'address' => "  12   Oak \n Street ",
        'latitude' => 25.7617,
        'longitude' => -80.1918,
        'created_by_id' => $this->admin->id,
        'fingerprint' => 'forged',
    ]))->assertCreated();

    $response->assertJsonPath('data.address', '12 Oak Street')
        ->assertJsonPath('data.country', 'US')
        ->assertJsonPath('data.full_address', '12 Oak Street, Miami, FL 33101')
        ->assertJsonPath('data.latitude', 25.7617)
        ->assertJsonPath('data.customers', [])
        ->assertJsonPath('data.created_by', $this->adjuster->name)
        ->assertJsonMissingPath('data.id')
        ->assertJsonMissingPath('data.fingerprint')
        ->assertJsonMissingPath('data.created_by_id');

    $property = Property::query()->where('uuid', $response->json('data.uuid'))->firstOrFail();

    expect($property->created_by_id)->toBe($this->adjuster->id)
        ->and($property->fingerprint)->toBe(PropertyFingerprint::of('12 Oak Street', null, '33101'));
});

it('stores the state as its upper-case USPS code and refuses anything else', function (): void {
    $this->actingAs($this->admin);

    $this->postJson('/api/properties', Fixtures::propertyPayload(['state' => ' fl ']))
        ->assertCreated()
        ->assertJsonPath('data.state', 'FL');

    foreach (['Florida', 'F', 'ZZ', ''] as $bad) {
        $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '9 Pine Rd', 'state' => $bad]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['state']);
    }

    // The list finds it whichever way the filter is typed.
    expect($this->getJson('/api/properties?state=fl')->json('total'))->toBe(1)
        ->and($this->getJson('/api/properties?state=FL')->json('total'))->toBe(1)
        ->and($this->getJson('/api/properties?state=TX')->json('total'))->toBe(0);
});

it('registers an address once, whatever its case, punctuation or spacing', function (): void {
    $this->actingAs($this->admin);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 Oak St.']))->assertCreated();

    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 OAK ST', 'zip_code' => '33101-9999']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['address']);

    // Another unit of the same building is another property.
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 Oak St', 'address_2' => 'Apt 3']))->assertCreated();
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 Oak St', 'address_2' => 'apt. 3']))->assertStatus(422);
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 Oak St', 'zip_code' => '33102']))->assertCreated();

    expect(Property::query()->count())->toBe(3);
});

it('refuses an update that moves a property onto a registered address, and keeps its own', function (): void {
    $oak = Fixtures::property(['address' => '12 Oak St', 'zip_code' => '33101']);
    $pine = Fixtures::property(['address' => '9 Pine Rd', 'zip_code' => '33101']);
    $this->actingAs($this->admin);

    $this->putJson("/api/properties/{$oak->uuid}", Fixtures::propertyPayload(['address' => '12 Oak St', 'city' => 'Hialeah']))
        ->assertOk()
        ->assertJsonPath('data.city', 'Hialeah');

    $this->putJson("/api/properties/{$oak->uuid}", Fixtures::propertyPayload(['address' => '9 pine rd']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['address']);

    expect($oak->fresh()?->address)->toBe('12 Oak St')->and($pine->fresh()?->address)->toBe('9 Pine Rd');
});

it('creates the property and links its customer in one transaction', function (): void {
    $customer = Fixtures::customer();
    $this->actingAs($this->admin);

    $this->postJson('/api/properties', Fixtures::propertyPayload(['customer_uuid' => $customer->uuid, 'role' => 'owner']))
        ->assertCreated()
        ->assertJsonPath('data.customers.0.uuid', $customer->uuid)
        ->assertJsonPath('data.customers.0.role', 'owner');
});

it('keeps the country on an update that leaves it out and refuses one that blanks it', function (): void {
    $property = Fixtures::property(['country' => 'US']);
    $this->actingAs($this->admin);

    $this->putJson("/api/properties/{$property->uuid}", Fixtures::propertyPayload(['address' => $property->address, 'zip_code' => $property->zip_code, 'city' => 'Hialeah']))
        ->assertOk()
        ->assertJsonPath('data.country', 'US');

    foreach ([null, ''] as $blank) {
        $this->putJson("/api/properties/{$property->uuid}", Fixtures::propertyPayload(['address' => $property->address, 'zip_code' => $property->zip_code, 'country' => $blank]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['country']);
    }

    expect($property->fresh()?->country)->toBe('US');
});

it('never serves a linked customer\'s email or phone through a property', function (): void {
    $customer = Fixtures::customer(['email' => 'maria@example.com', 'cell_phone' => '+13055550101']);
    $property = Fixtures::property();
    Fixtures::link($customer, $property);

    // Holds the property permissions and nothing about customers.
    $reader = User::factory()->create();
    $reader->givePermissionTo(['VIEW_ANY_PROPERTIES', 'VIEW_PROPERTIES']);
    $this->actingAs($reader);

    $list = $this->getJson('/api/properties')->assertOk();
    $detail = $this->getJson("/api/properties/{$property->uuid}")->assertOk();

    foreach ([$list->json('data.0.customers.0'), $detail->json('data.customers.0')] as $linked) {
        expect($linked)->toHaveKeys(['uuid', 'first_name', 'last_name', 'full_name', 'role'])
            ->not->toHaveKeys(['email', 'cell_phone', 'home_phone']);
    }

    expect($detail->getContent())->not->toContain('maria@example.com')->not->toContain('3055550101');
});

it('leaves no property behind when the customer vanishes between validation and save', function (): void {
    $customer = Fixtures::customer();
    // The request already passed; the customer is deleted before the action locks it.
    $customer->delete();

    expect(fn () => app(SavePropertyAction::class)->execute(
        $this->admin,
        Fixtures::propertyPayload(),
        customerUuid: $customer->uuid,
        role: PropertyRole::Owner,
    ))->toThrow(ModelNotFoundException::class);

    expect(Property::query()->count())->toBe(0);
});

it('refuses a customer that was deleted before the request', function (): void {
    $customer = Fixtures::customer();
    $customer->delete();
    $this->actingAs($this->admin);

    $this->postJson('/api/properties', Fixtures::propertyPayload(['customer_uuid' => $customer->uuid, 'role' => 'owner']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['customer_uuid']);

    expect(Property::query()->count())->toBe(0);
});

it('needs the right to update customers to link one while creating a property', function (): void {
    $customer = Fixtures::customer();
    $reader = User::factory()->create();
    $reader->givePermissionTo('CREATE_PROPERTIES');
    $this->actingAs($reader);

    $this->postJson('/api/properties', Fixtures::propertyPayload())->assertCreated();
    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '7 Other St', 'customer_uuid' => $customer->uuid, 'role' => 'owner']))->assertForbidden();
});

it('deletes and restores, frees the address while deleted and refuses a restore that would clash', function (): void {
    $property = Fixtures::property(['address' => '12 Oak St', 'zip_code' => '33101']);
    $this->actingAs($this->admin);

    $this->deleteJson("/api/properties/{$property->uuid}")->assertNoContent();
    $this->deleteJson("/api/properties/{$property->uuid}")->assertNotFound();
    $this->getJson('/api/properties')->assertJsonPath('total', 0);
    $this->getJson('/api/properties?trashed=1')->assertJsonPath('total', 1);
    $this->getJson("/api/properties/{$property->uuid}")->assertOk()->assertJsonPath('data.deleted_at', fn (?string $at): bool => $at !== null);

    $this->postJson('/api/properties', Fixtures::propertyPayload(['address' => '12 Oak St']))->assertCreated();

    $this->postJson("/api/properties/{$property->uuid}/restore")->assertStatus(422)->assertJsonValidationErrors(['uuids']);
    $this->postJson('/api/properties/bulk-restore', ['uuids' => [$property->uuid]])->assertStatus(422)->assertJsonValidationErrors(['uuids']);
    expect(Property::withTrashed()->where('uuid', $property->uuid)->firstOrFail()->trashed())->toBeTrue();
});

it('restores a deleted property whose address is still free', function (): void {
    $property = Fixtures::property();
    $property->delete();
    $this->actingAs($this->admin);

    $this->postJson("/api/properties/{$property->uuid}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
    $this->postJson("/api/properties/{$property->uuid}/restore")->assertNotFound();
});

it('deletes and restores in bulk, skipping what is unknown or already in that state', function (): void {
    $one = Fixtures::property();
    $two = Fixtures::property();
    $this->actingAs($this->admin);

    $this->postJson('/api/properties/bulk-delete', ['uuids' => [$one->uuid, $two->uuid, '0198f000-0000-7000-8000-000000000000']])
        ->assertOk()->assertJsonPath('affected', 2);
    $this->postJson('/api/properties/bulk-delete', ['uuids' => [$one->uuid]])->assertOk()->assertJsonPath('affected', 0);
    $this->postJson('/api/properties/bulk-restore', ['uuids' => [$one->uuid]])->assertOk()->assertJsonPath('affected', 1);
    $this->getJson('/api/properties')->assertJsonPath('total', 1);

    $this->postJson('/api/properties/bulk-delete', ['uuids' => []])->assertStatus(422);
});

it('serves the web screens with the props the frontend reads', function (): void {
    // The Vue pages come with /frontend-new; this pins the props they will read, not the files.
    config()->set('inertia.testing.ensure_pages_exist', false);
    $customer = Fixtures::customer();
    $property = Fixtures::property();
    Fixtures::link($customer, $property, PropertyRole::CoOwner);
    $this->actingAs($this->admin);

    $this->get('/properties')->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Properties/Index')
        ->has('properties.data', 1)
        ->where('properties.data.0.customers.0.role', 'co_owner')
        ->where('canCreate', true));

    $this->get("/properties/{$property->uuid}")->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Properties/Show')
        ->where('property.data.uuid', $property->uuid)
        ->has('roles', 3)
        ->where('canLinkCustomers', true));

    $this->get('/properties/create')->assertInertia(fn (AssertableInertia $page) => $page->component('Properties/Create')->has('roles', 3));
    $this->get("/properties/{$property->uuid}/edit")->assertInertia(fn (AssertableInertia $page) => $page->component('Properties/Edit'));
});

it('creates, updates, deletes and restores through the web with a redirect and a status', function (): void {
    $this->actingAs($this->admin);

    $created = $this->post('/properties', Fixtures::propertyPayload());
    $property = Property::query()->firstOrFail();
    $created->assertRedirect("/properties/{$property->uuid}")->assertSessionHas('status', 'Property created.');

    $this->put("/properties/{$property->uuid}", Fixtures::propertyPayload(['city' => 'Hialeah']))->assertRedirect("/properties/{$property->uuid}");
    expect($property->fresh()?->city)->toBe('Hialeah');

    $this->delete("/properties/{$property->uuid}")->assertSessionHas('status', 'Property deleted.');
    $this->patch("/properties/{$property->uuid}/restore")->assertSessionHas('status', 'Property restored.');

    $this->post('/properties', [])->assertSessionHasErrors(['address']);
});

it('audits which street, unit or coordinate fields an update changed, never their values', function (): void {
    $this->actingAs($this->admin);
    $uuid = $this->postJson('/api/properties', Fixtures::propertyPayload())->assertCreated()->json('data.uuid');
    $entries = fn () => Activity::query()->where('event', 'property.location_changed')->get();

    $this->putJson("/api/properties/{$uuid}", Fixtures::propertyPayload())->assertOk();
    expect($entries())->toHaveCount(0);

    $this->putJson("/api/properties/{$uuid}", Fixtures::propertyPayload(['address' => '999 Other Avenue', 'address_2' => 'Apt 7']))->assertOk();

    $entry = $entries()->sole();
    expect($entry->getProperty('changed'))->toBe(['address', 'address_2'])
        ->and($entry->causer_id)->toBe($this->admin->id)
        ->and(json_encode($entry->properties))->not->toContain('Other Avenue', 'Apt 7');
});

it('clears the coordinates when the address changes and none come with it', function (): void {
    $this->actingAs($this->admin);
    $at = ['latitude' => 25.1, 'longitude' => -80.1];
    $uuid = $this->postJson('/api/properties', Fixtures::propertyPayload($at))->assertCreated()->json('data.uuid');
    $update = fn (array $changes) => $this->putJson("/api/properties/{$uuid}", Fixtures::propertyPayload($changes))->assertOk();

    // The same address, only spelled differently: they still hold.
    $update(['address' => '12 oak street'])->assertJsonPath('data.latitude', 25.1);
    // A new address that brings its own.
    $update(['address' => '5 Pine Road', 'latitude' => 26.5, 'longitude' => -81.5])->assertJsonPath('data.latitude', 26.5);
    // A new address with none.
    $update(['address' => '999 Other Avenue'])
        ->assertJsonPath('data.latitude', null)
        ->assertJsonPath('data.longitude', null);
});

it('finds the ZIP+4 forms of a five digit zip', function (): void {
    Fixtures::property(['address' => '1 First St', 'zip_code' => '33101']);
    Fixtures::property(['address' => '2 Second St', 'zip_code' => '33101-1234']);
    Fixtures::property(['address' => '3 Third St', 'zip_code' => '33102']);
    $this->actingAs($this->admin);

    $this->getJson('/api/properties?zip_code=33101')->assertOk()->assertJsonPath('total', 2);
    $this->getJson('/api/properties?zip_code=33101-1234')->assertOk()->assertJsonPath('total', 1);
});
