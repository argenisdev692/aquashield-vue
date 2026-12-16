<?php

declare(strict_types=1);

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Modules\Customers\Models\Customer;
use Modules\Customers\Tests\Support\CustomerFixtures as Fixtures;
use Spatie\Activitylog\Models\Activity;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);

    $this->admin = Fixtures::user('ADMIN');
    $this->adjuster = Fixtures::user('PUBLIC_ADJUSTER');
    // Authenticated, but with no role: holds no customer permission at all.
    $this->outsider = User::factory()->create();
});

it('sends a guest to the login on the web and answers 401 on the API', function (): void {
    $customer = Fixtures::customer();

    $this->get('/customers')->assertRedirect('/login');
    $this->getJson('/api/customers')->assertUnauthorized();
    $this->postJson('/api/customers', Fixtures::customerPayload())->assertUnauthorized();
    $this->getJson("/api/customers/{$customer->uuid}")->assertUnauthorized();
    $this->putJson("/api/customers/{$customer->uuid}", Fixtures::customerPayload())->assertUnauthorized();
    $this->deleteJson("/api/customers/{$customer->uuid}")->assertUnauthorized();
    $this->postJson('/api/customers/bulk-delete', ['uuids' => [$customer->uuid]])->assertUnauthorized();
});

it('answers 403 to a user without the permission, on every verb', function (): void {
    $customer = Fixtures::customer();
    $uuid = $customer->uuid;
    $this->actingAs($this->outsider);

    // Web first: an API request leaves sanctum as the default guard for the rest of the test.
    $this->get('/customers')->assertForbidden();
    $this->get('/customers/create')->assertForbidden();
    $this->get("/customers/{$uuid}")->assertForbidden();
    $this->get("/customers/{$uuid}/edit")->assertForbidden();
    $this->get('/customers/export/csv')->assertForbidden();

    $this->getJson('/api/customers')->assertForbidden();
    $this->postJson('/api/customers', Fixtures::customerPayload())->assertForbidden();
    $this->getJson("/api/customers/{$uuid}")->assertForbidden();
    $this->putJson("/api/customers/{$uuid}", Fixtures::customerPayload())->assertForbidden();
    $this->deleteJson("/api/customers/{$uuid}")->assertForbidden();
    $this->postJson("/api/customers/{$uuid}/restore")->assertForbidden();
    $this->postJson('/api/customers/bulk-delete', ['uuids' => [$uuid]])->assertForbidden();
    $this->postJson('/api/customers/bulk-restore', ['uuids' => [$uuid]])->assertForbidden();

    expect(Customer::query()->count())->toBe(1);
});

it('lets an adjuster read, create and update but not delete, restore, bulk or export', function (): void {
    $customer = Fixtures::customer();
    $this->actingAs($this->adjuster);

    $this->getJson('/api/customers')->assertOk();
    $this->getJson("/api/customers/{$customer->uuid}")->assertOk();
    $this->postJson('/api/customers', Fixtures::customerPayload())->assertCreated();
    $this->putJson("/api/customers/{$customer->uuid}", Fixtures::customerPayload(['email' => 'other@example.com']))->assertOk();

    $this->deleteJson("/api/customers/{$customer->uuid}")->assertForbidden();
    $this->postJson("/api/customers/{$customer->uuid}/restore")->assertForbidden();
    $this->postJson('/api/customers/bulk-delete', ['uuids' => [$customer->uuid]])->assertForbidden();
    $this->getJson('/api/customers/export/csv')->assertForbidden();
});

it('answers 422 with a message per rule on create', function (): void {
    $this->actingAs($this->admin);

    $this->postJson('/api/customers', [])->assertStatus(422)->assertJsonValidationErrors(['first_name', 'email', 'cell_phone', 'home_phone']);

    // One way to reach the customer is enough, and none is not.
    $this->postJson('/api/customers', ['first_name' => 'Ana'])->assertStatus(422)->assertJsonValidationErrors(['email']);
    $this->postJson('/api/customers', ['first_name' => 'Ana', 'home_phone' => '3055550101'])->assertCreated();

    $this->postJson('/api/customers', Fixtures::customerPayload(['email' => 'not-an-email']))->assertStatus(422)->assertJsonValidationErrors(['email']);
    $this->postJson('/api/customers', Fixtures::customerPayload(['cell_phone' => 'call me']))->assertStatus(422)->assertJsonValidationErrors(['cell_phone']);
    $this->postJson('/api/customers', Fixtures::customerPayload(['first_name' => str_repeat('a', 101)]))->assertStatus(422)->assertJsonValidationErrors(['first_name']);
});

it('stores every phone as E.164 and refuses what it cannot', function (): void {
    $this->actingAs($this->admin);

    // US numbers in any layout, and an international one with its spaces and punctuation dropped.
    $this->postJson('/api/customers', Fixtures::customerPayload(['email' => 'a@example.com', 'cell_phone' => '1 (305) 555-0101', 'home_phone' => '+44 20 7946 0958']))
        ->assertCreated()
        ->assertJsonPath('data.cell_phone', '+13055550101')
        ->assertJsonPath('data.home_phone', '+442079460958');

    // A local number without its area code, and a number too long to be one, are not stored raw.
    foreach (['555-0101', '+1 305 555 0101 9999 99999'] as $bad) {
        $this->postJson('/api/customers', Fixtures::customerPayload(['email' => 'b@example.com', 'cell_phone' => $bad]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cell_phone']);
    }

    // Only the first request wrote anything.
    expect(Customer::query()->count())->toBe(1);
});

it('creates a customer with its fields cleaned and the author taken from the session', function (): void {
    $this->actingAs($this->adjuster);

    $response = $this->postJson('/api/customers', Fixtures::customerPayload([
        'first_name' => "  Maria \n Elena ",
        'email' => 'Maria.Gonzalez@Example.COM',
        // Not a column anybody may write.
        'created_by_id' => $this->admin->id,
        'id' => 999,
        'uuid' => '00000000-0000-7000-8000-000000000000',
    ]))->assertCreated();

    $response->assertJsonPath('data.first_name', 'Maria Elena')
        ->assertJsonPath('data.email', 'maria.gonzalez@example.com')
        ->assertJsonPath('data.cell_phone', '+13055550101')
        ->assertJsonPath('data.full_name', 'Maria Elena Gonzalez')
        ->assertJsonPath('data.created_by', $this->adjuster->name)
        ->assertJsonMissingPath('data.id')
        ->assertJsonMissingPath('data.created_by_id');

    $customer = Customer::query()->where('uuid', $response->json('data.uuid'))->firstOrFail();

    expect($customer->created_by_id)->toBe($this->adjuster->id)
        ->and($customer->uuid)->not->toBe('00000000-0000-7000-8000-000000000000')
        ->and($customer->id)->not->toBe(999);
});

it('refuses a second active customer with the same email, whatever its case', function (): void {
    Fixtures::customer(['email' => 'maria@example.com']);
    $this->actingAs($this->admin);

    $this->postJson('/api/customers', Fixtures::customerPayload(['email' => 'MARIA@example.com']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});

it('keeps its own email on update and refuses another customer\'s', function (): void {
    $maria = Fixtures::customer(['email' => 'maria@example.com']);
    $luis = Fixtures::customer(['email' => 'luis@example.com']);
    $this->actingAs($this->admin);

    $this->putJson("/api/customers/{$maria->uuid}", Fixtures::customerPayload(['email' => 'maria@example.com', 'first_name' => 'Marie']))
        ->assertOk()
        ->assertJsonPath('data.first_name', 'Marie');

    $this->putJson("/api/customers/{$maria->uuid}", Fixtures::customerPayload(['email' => 'luis@example.com']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);

    expect($luis->fresh()?->email)->toBe('luis@example.com');
});

it('answers 404 for an unknown customer and for a malformed uuid', function (): void {
    $this->actingAs($this->admin);

    $this->getJson('/api/customers/0198f000-0000-7000-8000-000000000000')->assertNotFound();
    $this->putJson('/api/customers/0198f000-0000-7000-8000-000000000000', Fixtures::customerPayload())->assertNotFound();
    $this->getJson('/api/customers/1')->assertNotFound();
});

it('audits the name and the occupation and never the contact data', function (): void {
    $customer = Fixtures::customer(['first_name' => 'Maria', 'email' => 'maria@example.com']);
    $this->actingAs($this->admin);

    $this->putJson("/api/customers/{$customer->uuid}", Fixtures::customerPayload([
        'first_name' => 'Marie',
        'email' => 'marie@example.com',
        'cell_phone' => '3055550199',
    ]))->assertOk();

    $entry = Activity::query()->where('log_name', 'customers')->where('subject_id', $customer->id)->where('event', 'updated')->latest('id')->firstOrFail();
    $logged = array_keys($entry->attribute_changes?->toArray()['attributes'] ?? []);

    expect($logged)->toContain('first_name')
        ->not->toContain('email', 'cell_phone', 'home_phone');
});

it('deletes and restores, frees the email while deleted and refuses a restore that would clash', function (): void {
    $customer = Fixtures::customer(['email' => 'maria@example.com']);
    $this->actingAs($this->admin);

    $this->deleteJson("/api/customers/{$customer->uuid}")->assertNoContent();
    $this->deleteJson("/api/customers/{$customer->uuid}")->assertNotFound();
    $this->getJson('/api/customers')->assertJsonPath('total', 0);
    $this->getJson('/api/customers?trashed=1')->assertJsonPath('total', 1);
    // A deleted customer can still be opened, so the screen can offer to restore it.
    $this->getJson("/api/customers/{$customer->uuid}")->assertOk()->assertJsonPath('data.deleted_at', fn (?string $at): bool => $at !== null);

    // The same person is registered again, with the same email.
    $this->postJson('/api/customers', Fixtures::customerPayload(['email' => 'maria@example.com']))->assertCreated();

    $this->postJson("/api/customers/{$customer->uuid}/restore")->assertStatus(422)->assertJsonValidationErrors(['uuids']);
    expect(Customer::withTrashed()->where('uuid', $customer->uuid)->firstOrFail()->trashed())->toBeTrue();
});

it('restores a deleted customer whose email is still free', function (): void {
    $customer = Fixtures::customer(['email' => 'maria@example.com']);
    $customer->delete();
    $this->actingAs($this->admin);

    $this->postJson("/api/customers/{$customer->uuid}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
    $this->postJson("/api/customers/{$customer->uuid}/restore")->assertNotFound();
});

it('deletes and restores in bulk, skipping what is unknown or already in that state', function (): void {
    $one = Fixtures::customer();
    $two = Fixtures::customer();
    $this->actingAs($this->admin);

    $this->postJson('/api/customers/bulk-delete', ['uuids' => [$one->uuid, $two->uuid, '0198f000-0000-7000-8000-000000000000']])
        ->assertOk()->assertJsonPath('affected', 2);
    $this->postJson('/api/customers/bulk-delete', ['uuids' => [$one->uuid]])->assertOk()->assertJsonPath('affected', 0);

    $this->postJson('/api/customers/bulk-restore', ['uuids' => [$one->uuid]])->assertOk()->assertJsonPath('affected', 1);
    $this->getJson('/api/customers')->assertJsonPath('total', 1);

    $this->postJson('/api/customers/bulk-delete', ['uuids' => []])->assertStatus(422);
    $this->postJson('/api/customers/bulk-delete', ['uuids' => ['not-a-uuid']])->assertStatus(422);
});

it('serves the web screens with the props the frontend reads', function (): void {
    // The Vue pages come with /frontend-new; this pins the props they will read, not the files.
    config()->set('inertia.testing.ensure_pages_exist', false);
    $customer = Fixtures::customer();
    $property = Fixtures::property();
    Fixtures::link($customer, $property);
    $this->actingAs($this->admin);

    $this->get('/customers')->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Customers/Index')
        ->has('customers.data', 1)
        ->where('customers.data.0.properties.0.role', 'owner')
        ->where('canCreate', true)
        ->where('canExport', true));

    $this->get("/customers/{$customer->uuid}")->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Customers/Show')
        ->where('customer.data.uuid', $customer->uuid)
        ->has('roles', 3)
        ->where('canLinkProperties', true));

    $this->get('/customers/create')->assertInertia(fn (AssertableInertia $page) => $page->component('Customers/Create'));
    $this->get("/customers/{$customer->uuid}/edit")->assertInertia(fn (AssertableInertia $page) => $page->component('Customers/Edit'));
});

it('creates, updates, deletes and restores through the web with a redirect and a status', function (): void {
    $this->actingAs($this->admin);

    $created = $this->post('/customers', Fixtures::customerPayload());
    $customer = Customer::query()->firstOrFail();
    $created->assertRedirect("/customers/{$customer->uuid}")->assertSessionHas('status', 'Customer created.');

    $this->put("/customers/{$customer->uuid}", Fixtures::customerPayload(['first_name' => 'Marie']))
        ->assertRedirect("/customers/{$customer->uuid}");
    expect($customer->fresh()?->first_name)->toBe('Marie');

    $this->delete("/customers/{$customer->uuid}")->assertSessionHas('status', 'Customer deleted.');
    $this->patch("/customers/{$customer->uuid}/restore")->assertSessionHas('status', 'Customer restored.');

    $this->post('/customers', [])->assertSessionHasErrors(['first_name']);
});

it('audits which contact fields an update changed, never their values', function (): void {
    $customer = Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Gonzalez', 'occupation' => 'Teacher', 'email' => 'maria@example.com', 'cell_phone' => '+13055550101', 'home_phone' => null]);
    $this->actingAs($this->admin);
    $payload = Fixtures::customerPayload(['email' => 'maria@example.com', 'cell_phone' => '+13055550101']);
    $entries = fn () => Activity::query()->where('event', 'customer.contact_changed')->get();

    $this->putJson("/api/customers/{$customer->uuid}", $payload)->assertOk();
    expect($entries())->toHaveCount(0);

    $this->putJson("/api/customers/{$customer->uuid}", [...$payload, 'email' => 'other@example.com', 'cell_phone' => '3055550199'])->assertOk();

    $entry = $entries()->sole();
    expect($entry->getProperty('changed'))->toBe(['email', 'cell_phone'])
        ->and($entry->causer_id)->toBe($this->admin->id)
        ->and(json_encode($entry->properties))->not->toContain('other@example.com', '3055550199');
});

it('refuses a phone that carries anything but one number instead of folding it into the digits', function (string $typed): void {
    $this->actingAs($this->admin);

    $this->postJson('/api/customers', Fixtures::customerPayload(['cell_phone' => $typed]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['cell_phone']);

    expect(Customer::query()->count())->toBe(0);
})->with(['+1 305 555 0101 ext 5', '+13055550101 / 22', '+abc 3055550101', 'call me 305 555 0101']);

it('still accepts the ways a single number is written', function (string $typed): void {
    $this->actingAs($this->admin);

    $this->postJson('/api/customers', Fixtures::customerPayload(['cell_phone' => $typed]))
        ->assertCreated()
        ->assertJsonPath('data.cell_phone', '+13055550101');
})->with(['(305) 555-0101', '(+1) 305.555.0101', '+1-305-555-0101', '305–555–0101']);
