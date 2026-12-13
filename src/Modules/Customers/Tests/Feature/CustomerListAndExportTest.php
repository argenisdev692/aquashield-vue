<?php

declare(strict_types=1);

use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Tests\Support\CustomerFixtures as Fixtures;
use Shared\Support\ExportLimit;
use Shared\Support\SearchPattern;
use Spatie\Activitylog\Models\Activity;
use Symfony\Component\HttpKernel\Exception\HttpException;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);

    $this->admin = Fixtures::user('ADMIN');
    $this->actingAs($this->admin);

    $this->names = fn (string $query = '') => collect($this->getJson('/api/customers'.$query)->assertOk()->json('data'))
        ->pluck('first_name')->sort()->values()->all();
});

it('matches every word of the search against the name, email and occupation', function (): void {
    Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Gonzalez', 'email' => 'maria@example.com', 'occupation' => 'Teacher']);
    Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Lopez', 'email' => 'mlopez@example.com', 'occupation' => 'Nurse']);
    Fixtures::customer(['first_name' => 'Luis', 'last_name' => 'Gonzalez', 'email' => 'luis@example.com', 'occupation' => 'Nurse']);

    expect(($this->names)('?search=maria'))->toBe(['Maria', 'Maria'])
        ->and(($this->names)('?search=maria+gonzalez'))->toBe(['Maria'])
        ->and(($this->names)('?search=GONZALEZ'))->toBe(['Luis', 'Maria'])
        ->and(($this->names)('?search=nurse+luis'))->toBe(['Luis'])
        ->and(($this->names)('?search=mlopez@'))->toBe(['Maria'])
        ->and(($this->names)('?search=nobody'))->toBe([]);
});

it('treats % and _ in the search as plain characters', function (): void {
    Fixtures::customer(['first_name' => 'Maria', 'occupation' => 'Teacher']);
    Fixtures::customer(['first_name' => 'Luis', 'occupation' => '100% remote']);

    expect(($this->names)('?search=%25'))->toBe(['Luis'])
        ->and(($this->names)('?search=_'))->toBe([]);
});

it('counts only the first six words of a search, so a long one cannot fan out into dozens of predicates', function (): void {
    Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Gonzalez', 'occupation' => 'Teacher']);

    expect(SearchPattern::words("  maria \n gonzalez  teacher  a b c d e f  "))->toBe(['maria', 'gonzalez', 'teacher', 'a', 'b', 'c'])
        ->and(SearchPattern::words(null))->toBe([])
        ->and(SearchPattern::words('   '))->toBe([]);

    // Six words that all match, then one that matches nothing: the seventh is not asked.
    expect(($this->names)('?search='.urlencode('maria gonzalez teacher maria gonzalez teacher zzz')))->toBe(['Maria'])
        ->and(($this->names)('?search='.urlencode('maria gonzalez zzz')))->toBe([]);
});

it('finds a customer by the digits of a phone typed however the caller wrote it', function (): void {
    Fixtures::customer(['first_name' => 'Maria', 'cell_phone' => '+13055550101', 'home_phone' => null]);
    Fixtures::customer(['first_name' => 'Luis', 'cell_phone' => '+17865550202', 'home_phone' => '+13055550303']);

    expect(($this->names)('?search='.urlencode('(305) 555-0101')))->toBe(['Maria'])
        ->and(($this->names)('?search=555-0202'))->toBe(['Luis'])
        ->and(($this->names)('?search=5550303'))->toBe(['Luis'])
        ->and(($this->names)('?search=305'))->toBe(['Luis', 'Maria']);
});

it('filters by property, creation dates and deletion, together', function (): void {
    $maria = Fixtures::customer(['first_name' => 'Maria', 'created_at' => '2026-03-10 23:30:00']);
    $luis = Fixtures::customer(['first_name' => 'Luis', 'created_at' => '2026-03-11 00:30:00']);
    $ana = Fixtures::customer(['first_name' => 'Ana', 'created_at' => '2026-03-20 12:00:00']);
    $house = Fixtures::property();
    Fixtures::link($maria, $house, PropertyRole::Owner);
    Fixtures::link($luis, $house, PropertyRole::CoOwner);
    $ana->delete();

    // Whole UTC days, both ends included.
    expect(($this->names)('?date_from=2026-03-10&date_to=2026-03-10'))->toBe(['Maria'])
        ->and(($this->names)('?date_from=2026-03-11'))->toBe(['Luis'])
        ->and(($this->names)('?date_to=2026-03-11'))->toBe(['Luis', 'Maria'])
        ->and(($this->names)("?property={$house->uuid}"))->toBe(['Luis', 'Maria'])
        ->and(($this->names)("?property={$house->uuid}&date_from=2026-03-11"))->toBe(['Luis'])
        ->and(($this->names)('?trashed=1'))->toBe(['Ana'])
        ->and(($this->names)('?filter[trashed]=1'))->toBe(['Ana']);
});

it('answers 422 for a window that ends before it starts and for filters it does not know', function (): void {
    $this->getJson('/api/customers?date_from=2026-03-12&date_to=2026-03-10')->assertStatus(422)->assertJsonValidationErrors(['date_from']);
    $this->getJson('/api/customers?date_from=12/03/2026')->assertStatus(422);
    $this->getJson('/api/customers?property=not-a-uuid')->assertStatus(422);
    $this->getJson('/api/customers?sort=password')->assertStatus(422);
    $this->getJson('/api/customers?sort=-email;drop')->assertStatus(422);
});

it('sorts by an allowlisted column with the uuid breaking ties, and caps the page size', function (): void {
    Fixtures::customer(['first_name' => 'Bea']);
    Fixtures::customer(['first_name' => 'Abe']);
    Fixtures::customer(['first_name' => 'Cal']);

    $first = fn (string $sort) => $this->getJson("/api/customers?sort={$sort}")->json('data.0.first_name');

    expect($first('first_name'))->toBe('Abe')->and($first('-first_name'))->toBe('Cal');

    $this->getJson('/api/customers?per_page=2&page=2')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('total', 3)->assertJsonPath('per_page', 2);
    $this->getJson('/api/customers?per_page=101')->assertStatus(422);
    $this->getJson('/api/customers?per_page=0')->assertStatus(422);
});

it('reads a page in the same number of queries however many customers and properties it holds', function (): void {
    $count = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/customers?per_page=50')->assertOk();

        return count(DB::getQueryLog());
    };

    foreach (range(1, 2) as $i) {
        $customer = Fixtures::customer();
        Fixtures::link($customer, Fixtures::property(), PropertyRole::Owner);
    }

    $count();
    $small = $count();

    foreach (range(1, 25) as $i) {
        $customer = Fixtures::customer();
        Fixtures::link($customer, Fixtures::property(), PropertyRole::Owner);
        Fixtures::link($customer, Fixtures::property(), PropertyRole::CoOwner);
    }

    expect($count())->toBe($small);
});

it('reads a property page in a fixed number of queries too', function (): void {
    $count = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/properties?per_page=50')->assertOk();

        return count(DB::getQueryLog());
    };

    $house = Fixtures::property();
    Fixtures::link(Fixtures::customer(), $house, PropertyRole::Owner);

    $count();
    $small = $count();

    foreach (range(1, 20) as $i) {
        $property = Fixtures::property();
        Fixtures::link(Fixtures::customer(), $property, PropertyRole::Owner);
        Fixtures::link(Fixtures::customer(), $property, PropertyRole::CoOwner);
    }

    expect($count())->toBe($small);
});

it('exports the filtered list as CSV, XLSX and PDF, and audits the export without personal data', function (): void {
    $maria = Fixtures::customer(['first_name' => 'Maria', 'email' => 'maria@example.com', 'cell_phone' => '+13055550101']);
    Fixtures::customer(['first_name' => 'Luis']);
    Fixtures::link($maria, Fixtures::property(['address' => '12 Oak St', 'city' => 'Miami', 'state' => 'FL', 'zip_code' => '33101']), PropertyRole::CoOwner);

    $csv = $this->get('/customers/export/csv?search=maria')->assertOk();
    $body = $csv->streamedContent();

    expect($csv->headers->get('content-type'))->toContain('text/csv')
        ->and($body)->toContain('First name', 'Maria', 'maria@example.com', '(305) 555-0101', '12 Oak St, Miami, FL 33101 (Co-owner)')
        ->not->toContain('Luis');

    // Web first: an API request leaves sanctum as the default guard for the rest of the test.
    $this->get('/customers/export/pdf')->assertOk()->assertHeader('content-type', 'application/pdf');
    $this->get('/customers/export/docx')->assertNotFound();
    $this->get('/api/customers/export/xlsx')->assertOk();

    $entry = Activity::query()->where('event', 'customer.exported')->latest('id')->firstOrFail();
    expect($entry->getProperty('format'))->not->toBeNull()
        ->and(json_encode($entry->properties))->not->toContain('maria', 'Maria');
});

it('neutralises a formula typed into a customer name before it reaches a spreadsheet', function (): void {
    Fixtures::customer(['first_name' => '=HYPERLINK("http://evil.test")', 'last_name' => '+cmd']);

    $body = $this->get('/customers/export/csv')->assertOk()->streamedContent();

    expect($body)->toContain("'=HYPERLINK")->toContain("'+cmd")->not->toContain(',=HYPERLINK');
});

it('exports the filtered property list as CSV, XLSX and PDF, and audits the export without the address', function (): void {
    $oak = Fixtures::property(['address' => '12 Oak St', 'city' => 'Miami', 'state' => 'FL', 'zip_code' => '33101']);
    Fixtures::property(['address' => '9 Pine Rd', 'city' => 'Austin', 'state' => 'TX', 'zip_code' => '73301']);
    $maria = Fixtures::customer(['first_name' => 'Maria', 'last_name' => 'Gonzalez', 'email' => 'maria@example.com', 'cell_phone' => '+13055550101']);
    Fixtures::link($maria, $oak, PropertyRole::Owner);

    // The state filter is the list's own, and a lower-case code still finds the upper-case one.
    $csv = $this->get('/properties/export/csv?state=fl')->assertOk();
    $body = $csv->streamedContent();

    expect($csv->headers->get('content-type'))->toContain('text/csv')
        ->and($body)->toContain('Address', '12 Oak St', 'Miami', 'FL', '33101', 'Maria Gonzalez (Owner)')
        ->not->toContain('Pine')
        // The customer's contact data is not part of a property export.
        ->not->toContain('maria@example.com')->not->toContain('555-0101')->not->toContain('+13055550101');

    // Web first: an API request leaves sanctum as the default guard for the rest of the test.
    $this->get('/properties/export/pdf?customer='.$maria->uuid)->assertOk()->assertHeader('content-type', 'application/pdf');
    $this->get('/properties/export/docx')->assertNotFound();
    $this->get('/api/properties/export/xlsx')->assertOk();

    $entry = Activity::query()->where('event', 'property.exported')->latest('id')->firstOrFail();
    expect($entry->getProperty('format'))->not->toBeNull()
        ->and(json_encode($entry->properties))->not->toContain('Oak', 'Maria', 'Miami');
});

it('applies the list filters to the property export and rejects the ones it does not know', function (): void {
    Fixtures::property(['address' => '12 Oak St', 'city' => 'Miami', 'zip_code' => '33101']);
    Fixtures::property(['address' => '9 Pine Rd', 'city' => 'Miami', 'zip_code' => '33102']);
    Fixtures::property(['address' => '4 Elm Ave', 'city' => 'Miami', 'zip_code' => '33101'])->delete();

    $active = $this->get('/properties/export/csv?zip_code=33101')->assertOk()->streamedContent();
    $trashed = $this->get('/properties/export/csv?trashed=1')->assertOk()->streamedContent();

    expect($active)->toContain('12 Oak St')->not->toContain('Pine')->not->toContain('Elm')
        ->and($trashed)->toContain('4 Elm Ave')->not->toContain('Oak');

    // The same contract as the list: a window that ends before it starts is a 422, not a silently empty file.
    $this->getJson('/api/properties/export/csv?date_from=2026-05-02&date_to=2026-05-01')->assertStatus(422);
    $this->getJson('/api/properties/export/csv?sort=fingerprint')->assertStatus(422);
});

it('neutralises a formula typed into a property address before it reaches a spreadsheet', function (): void {
    Fixtures::property(['address' => '=HYPERLINK("http://evil.test")', 'address_2' => '@SUM(1)']);

    $body = $this->get('/properties/export/csv')->assertOk()->streamedContent();

    expect($body)->toContain("'=HYPERLINK")->toContain("'@SUM")->not->toContain(',=HYPERLINK');
});

it('refuses an export above the row cap before streaming anything', function (): void {
    Fixtures::customer();

    // The PDF ceiling is the lowest; the real one is asserted without creating hundreds of rows.
    expect(ExportLimit::for('pdf'))->toBe(500);
    expect(fn () => ExportLimit::ensureWithin(501, 'pdf'))->toThrow(HttpException::class);

    expect(Customer::query()->count())->toBe(1);
});

it('audits an export before the first row, so a download cut off halfway still leaves a trace', function (string $resource, string $event): void {
    Fixtures::customer();
    Fixtures::property();
    $logged = fn (string $name) => Activity::query()->where('event', $name)->count();

    // The body is streamed lazily: nothing has been read from this response yet.
    $response = $this->get("/{$resource}/export/csv")->assertOk();
    expect($logged("{$event}.export_started"))->toBe(1)
        ->and($logged("{$event}.exported"))->toBe(0);

    $response->streamedContent();
    expect($logged("{$event}.exported"))->toBe(1);
})->with([['customers', 'customer'], ['properties', 'property']]);

it('does not load who added each row for an export, which never prints it', function (string $resource): void {
    Fixtures::link(Fixtures::customer(), Fixtures::property());

    DB::enableQueryLog();
    $this->get("/{$resource}/export/csv")->assertOk()->streamedContent();
    $queries = collect(DB::getQueryLog())->pluck('query');
    DB::disableQueryLog();

    expect($queries->filter(fn (string $query): bool => str_contains($query, 'from "users" where "users"."id" in')))->toBeEmpty()
        ->and($queries->filter(fn (string $query): bool => str_contains($query, 'inner join "customer_property"')))->toHaveCount(1);
})->with(['customers', 'properties']);

it('finds a phone pasted whole with its country code, in any layout', function (string $typed): void {
    Fixtures::customer(['first_name' => 'Maria', 'cell_phone' => '+13055550101', 'home_phone' => null]);
    Fixtures::customer(['first_name' => 'Luis', 'cell_phone' => '+17865550202', 'home_phone' => null]);

    expect(($this->names)('?search='.urlencode($typed)))->toBe(['Maria']);
})->with(['+1 305 555 0101', '+1 (305) 555-0101', '(+1) 305.555.0101', '1 305 555 0101', '305 555 0101', '+1 305 555']);

it('looks for a number in the name and email as well as in the phones', function (): void {
    Fixtures::customer(['first_name' => 'Maria', 'email' => 'maria1985@example.com', 'cell_phone' => null, 'home_phone' => '+17865550202']);
    Fixtures::customer(['first_name' => 'Luis', 'email' => 'luis@example.com', 'cell_phone' => '+13051985000', 'home_phone' => null]);

    expect(($this->names)('?search=1985'))->toBe(['Luis', 'Maria']);
});

it('keeps the country code of a number from outside the US in an export', function (): void {
    Fixtures::customer(['cell_phone' => '+13055550101', 'home_phone' => '+442079460958']);

    expect($this->get('/customers/export/csv')->assertOk()->streamedContent())
        ->toContain('(305) 555-0101', '+44 20 7946 0958');
});

it('reads trashed as the documented boolean as well as 1 and 0', function (): void {
    Fixtures::customer(['first_name' => 'Maria']);
    Fixtures::customer(['first_name' => 'Ana'])->delete();

    expect(($this->names)('?trashed=true'))->toBe(['Ana'])
        ->and(($this->names)('?filter[trashed]=true'))->toBe(['Ana'])
        ->and(($this->names)('?trashed=false'))->toBe(['Maria']);
    $this->getJson('/api/customers?trashed=yes')->assertStatus(422);
});
