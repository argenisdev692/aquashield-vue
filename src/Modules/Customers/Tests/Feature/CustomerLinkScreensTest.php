<?php

declare(strict_types=1);

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Property;
use Modules\Customers\Tests\Support\CustomerFixtures as Fixtures;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);

    $this->admin = Fixtures::user('ADMIN');
    $this->adjuster = Fixtures::user('PUBLIC_ADJUSTER');
});

it('keeps the link searches behind the session and both permissions', function (): void {
    $customer = Fixtures::customer();
    $property = Fixtures::property();
    $urls = ["/customers/{$customer->uuid}/property-options", "/properties/{$property->uuid}/customer-options"];

    foreach ($urls as $url) {
        $this->getJson($url)->assertUnauthorized();
    }

    // May update customers, but may list neither side.
    $halfway = User::factory()->create();
    $halfway->givePermissionTo('UPDATE_CUSTOMER');
    $this->actingAs($halfway);

    foreach ($urls as $url) {
        $this->getJson($url)->assertForbidden();
    }

    // May list both sides, but may not change a customer.
    $reader = User::factory()->create();
    $reader->givePermissionTo(['VIEW_ANY_CUSTOMER', 'VIEW_ANY_PROPERTIES']);
    $this->actingAs($reader);

    foreach ($urls as $url) {
        $this->getJson($url)->assertForbidden();
    }
});

it('offers a customer the properties they do not have yet', function (): void {
    $customer = Fixtures::customer();
    $linked = Fixtures::property(['address' => '1 Linked Road']);
    $free = Fixtures::property(['address' => '2 Free Road', 'address_2' => null, 'city' => 'Miami', 'state' => 'FL', 'zip_code' => '33101']);
    Fixtures::property(['address' => '9 Deleted Road'])->delete();
    Fixtures::link($customer, $linked);
    $this->actingAs($this->adjuster);

    $this->getJson("/customers/{$customer->uuid}/property-options")
        ->assertOk()
        ->assertExactJson(['options' => [['uuid' => $free->uuid, 'label' => '2 Free Road, Miami, FL 33101', 'detail' => null]]]);

    $this->getJson("/customers/{$customer->uuid}/property-options?search=linked")->assertOk()->assertExactJson(['options' => []]);
});

it('offers a property the customers it does not have yet, ten at most', function (): void {
    $property = Fixtures::property();
    $owner = Fixtures::customer(['first_name' => 'Ana', 'last_name' => 'Owner']);
    $other = Fixtures::customer(['first_name' => 'Zoe', 'last_name' => 'Other', 'email' => 'zoe@example.com']);
    Fixtures::link($owner, $property, PropertyRole::Owner);
    $this->actingAs($this->admin);

    $this->getJson("/properties/{$property->uuid}/customer-options?search=zoe")
        ->assertOk()
        ->assertExactJson(['options' => [['uuid' => $other->uuid, 'label' => 'Zoe Other', 'detail' => 'zoe@example.com']]]);

    for ($i = 0; $i < 12; $i++) {
        Fixtures::customer();
    }

    $this->getJson("/properties/{$property->uuid}/customer-options")->assertOk()->assertJsonCount(10, 'options');
    $this->getJson("/properties/{$property->uuid}/customer-options?search=".str_repeat('a', 151))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['search']);
});

it('answers 404 to a search for a record that does not exist', function (): void {
    $this->actingAs($this->admin);
    $unknown = '0198f000-0000-7000-8000-000000000000';

    $this->getJson("/customers/{$unknown}/property-options")->assertNotFound();
    $this->getJson("/properties/{$unknown}/customer-options")->assertNotFound();
});

it('names the customer a new property is for, and returns to their page', function (): void {
    config()->set('inertia.testing.ensure_pages_exist', false);
    $customer = Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Gomez']);
    $this->actingAs($this->adjuster);

    $this->get("/properties/create?customer={$customer->uuid}")->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Properties/Create')
        ->where('customer.uuid', $customer->uuid)
        ->where('customer.label', 'Maria Gomez')
        ->has('googleMapsApiKey'));

    $this->get('/properties/create?customer=not-a-uuid')->assertInertia(fn (AssertableInertia $page) => $page->where('customer', null));

    $this->post('/properties', Fixtures::propertyPayload(['customer_uuid' => $customer->uuid, 'role' => 'owner']))
        ->assertRedirect("/customers/{$customer->uuid}")
        ->assertSessionHas('status', 'Property created.');

    expect(Property::query()->count())->toBe(1);
});

it('names no customer to someone who may not link one', function (): void {
    config()->set('inertia.testing.ensure_pages_exist', false);
    $customer = Fixtures::customer();
    $creator = User::factory()->create(['email_verified_at' => now()]);
    $creator->givePermissionTo('CREATE_PROPERTIES');
    $this->actingAs($creator);

    $this->get("/properties/create?customer={$customer->uuid}")->assertInertia(fn (AssertableInertia $page) => $page->where('customer', null));
});
