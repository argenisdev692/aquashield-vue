<?php

declare(strict_types=1);

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\CompanyData\Models\CompanyData;
use Modules\TaxDocuments\Models\TaxPayee;
use Modules\TaxDocuments\Models\W9Form;
use Modules\TaxDocuments\Support\W9CertificationWording;
use Modules\TaxDocuments\Tests\Support\TaxDocumentFixtures;

uses(RefreshDatabase::class);

// Obvious placeholders only.
const WEB_TIN = '000004321';

const WEB_SIGNATURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

beforeEach(function (): void {
    $this->withoutVite();
    Storage::fake('r2_private');
    TaxDocumentFixtures::storeTemplate();
    $this->seed(RolePermissionSeeder::class);
    $this->admin = TaxDocumentFixtures::user('ADMIN');
    // Only this role holds the right to sign for the company by default.
    $this->signer = TaxDocumentFixtures::user('SUPER_ADMIN');
    CompanyData::query()->forceCreate(['company_name' => 'Example Co', 'user_id' => $this->admin->id]);
});

/** @return array<string, mixed> a draft with everything signing needs */
function webW9(): array
{
    return [
        'name' => 'Example Company LLC',
        'tax_classification' => 'llc',
        'llc_classification' => 'S',
        'address' => '100 Sample Street',
        'city' => 'Houston',
        'state' => 'TX',
        'zip_code' => '77000',
        'tin_type' => 'ein',
        'tin' => '00-0004321',
    ];
}

/** A draft of the company's own form, made through the screens. */
function webDraft(User $actor): string
{
    test()->actingAs($actor, 'web')->post('/tax-payees', ['kind' => 'company'])->assertSessionHasNoErrors()->assertRedirect();
    $payee = TaxPayee::query()->firstOrFail();

    test()->post("/tax-payees/{$payee->uuid}/w9-forms", webW9())->assertSessionHasNoErrors()->assertRedirect();

    return W9Form::query()->firstOrFail()->uuid;
}

it('sends a guest to sign in and a user without the right away', function (): void {
    $uuid = W9Form::factory()->create()->uuid;
    $payee = TaxPayee::query()->firstOrFail()->uuid;

    foreach (['/tax-payees', "/tax-payees/{$payee}", "/w9-forms/{$uuid}", "/w9-forms/{$uuid}/edit", "/w9-forms/{$uuid}/pdf"] as $url) {
        $this->get($url)->assertRedirect('/login');
    }

    $this->post('/tax-payees', ['kind' => 'vendor', 'display_name' => 'V'])->assertRedirect('/login');
    $this->post("/w9-forms/{$uuid}/sign")->assertRedirect('/login');

    $nobody = User::factory()->create();
    $this->actingAs($nobody);

    foreach (['/tax-payees', "/tax-payees/{$payee}", "/w9-forms/{$uuid}", "/w9-forms/{$uuid}/edit", "/w9-forms/{$uuid}/pdf"] as $url) {
        $this->get($url)->assertForbidden();
    }

    $this->post('/tax-payees', ['kind' => 'vendor', 'display_name' => 'V'])->assertForbidden();
    $this->put("/w9-forms/{$uuid}", ['name' => 'X'])->assertForbidden();
    $this->delete("/w9-forms/{$uuid}")->assertForbidden();
    $this->post("/w9-forms/{$uuid}/sign", [])->assertForbidden();
    $this->post("/w9-forms/{$uuid}/signed-copy", [])->assertForbidden();
});

it('hands the payee list its props, filtered by name and kind', function (): void {
    TaxPayee::factory()->create(['display_name' => 'North_Roof']);
    TaxPayee::factory()->create(['display_name' => 'NorthXRoof']);
    $this->actingAs($this->admin);

    $this->get('/tax-payees')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('TaxPayees/Index', false)
        ->where('payees.total', 2)
        ->where('canCreate', true)
        ->has('filters'));

    $this->get('/tax-payees?search=north_&filter[kind]=vendor')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('payees.total', 1)
        ->where('payees.data.0.display_name', 'North_Roof')
        ->where('filters.kind', 'vendor'));

    $this->get('/tax-payees?filter[kind]=other')->assertSessionHasErrors('kind');
    $this->get('/tax-payees?per_page=101')->assertSessionHasErrors('per_page');
});

it('creates payees from the screen and refuses what the rules refuse', function (): void {
    $this->actingAs($this->admin);

    $this->post('/tax-payees', ['kind' => 'company', 'display_name' => 'Ignored'])->assertRedirect()->assertSessionHas('status');
    expect(TaxPayee::query()->firstOrFail()->display_name)->toBe('Example Co');

    $this->post('/tax-payees', ['kind' => 'company'])->assertSessionHasErrors('kind');
    $this->post('/tax-payees', ['kind' => 'vendor'])->assertSessionHasErrors('display_name');

    $uuid = TaxPayee::query()->firstOrFail()->uuid;
    $this->put("/tax-payees/{$uuid}", ['display_name' => ''])->assertSessionHasErrors('display_name');
    $this->put("/tax-payees/{$uuid}", ['display_name' => 'Renamed Co'])->assertSessionHasNoErrors()->assertSessionHas('status');
    expect(TaxPayee::query()->firstOrFail()->display_name)->toBe('Renamed Co');
});

it('walks a draft through the screens without ever sending the number', function (): void {
    $uuid = webDraft($this->admin);

    $this->get("/w9-forms/{$uuid}/edit")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('W9Forms/Edit', false)
        ->where('form.masked_tin', '**-***4321')
        ->where('form.status', 'draft')
        ->where('payee.kind', 'company'));

    $show = $this->get("/w9-forms/{$uuid}")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('W9Forms/Show', false)
        ->where('abilities.can_update', true)
        ->where('abilities.can_sign_on_screen', false)
        ->where('certification', null));
    expect($show->getContent())->not->toContain(WEB_TIN);

    $this->put("/w9-forms/{$uuid}", ['state' => 'Texas'])->assertSessionHasErrors('state');
    $this->put("/w9-forms/{$uuid}", ['business_name' => 'Trade Name'])->assertRedirect("/w9-forms/{$uuid}")->assertSessionHas('status');
    expect(W9Form::query()->firstOrFail()->business_name)->toBe('Trade Name');

    $payee = TaxPayee::query()->firstOrFail()->uuid;
    $this->post("/tax-payees/{$payee}/w9-forms", [])->assertSessionHasErrors('payee');

    $this->get("/tax-payees/{$payee}")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('TaxPayees/Show', false)
        ->where('payee.forms.0.uuid', $uuid)
        ->where('formAbilities.0.can_delete', true));

    $this->delete("/w9-forms/{$uuid}")->assertRedirect("/tax-payees/{$payee}")->assertSessionHas('status');
    expect(W9Form::query()->count())->toBe(0);
});

it('gives the wording to the one who may sign, signs, and then freezes the form', function (): void {
    $uuid = webDraft($this->signer);
    $wording = W9CertificationWording::sha256();

    $this->get("/w9-forms/{$uuid}")->assertInertia(fn (Assert $page) => $page
        ->where('abilities.can_sign_on_screen', true)
        ->where('certification.sha256', $wording)
        ->where('signerName', $this->signer->name));

    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification' => true, 'certification_sha256' => 'stale'])
        ->assertSessionHasErrors('certification_sha256');
    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification_sha256' => $wording])
        ->assertSessionHasErrors('certification');
    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification' => true, 'certification_sha256' => $wording, 'signed_by_name' => 'Someone Else'])
        ->assertSessionHasErrors('signed_by_name');

    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification' => true, 'certification_sha256' => $wording])
        ->assertRedirect("/w9-forms/{$uuid}")
        ->assertSessionHas('status');

    expect(W9Form::query()->firstOrFail()->status->value)->toBe('signed');
    $this->get("/w9-forms/{$uuid}/edit")->assertForbidden();
    $this->put("/w9-forms/{$uuid}", ['name' => 'Changed'])->assertForbidden();
    $this->delete("/w9-forms/{$uuid}")->assertForbidden();
});

it('does not let an administrator sign for the company', function (): void {
    $uuid = webDraft($this->admin);

    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification' => true, 'certification_sha256' => W9CertificationWording::sha256()])
        ->assertForbidden();
    expect(W9Form::query()->firstOrFail()->status->value)->toBe('draft');
});

it('files a scan from the screen and checks it', function (): void {
    $uuid = webDraft($this->signer);
    $scan = UploadedFile::fake()->createWithContent('signed.pdf', "%PDF-1.4\n%fake\n");

    $this->post("/w9-forms/{$uuid}/signed-copy", ['file' => $scan, 'signed_by_name' => 'A Vendor', 'signed_on' => '2999-01-01'])
        ->assertSessionHasErrors('signed_on');
    $this->post("/w9-forms/{$uuid}/signed-copy", ['file' => UploadedFile::fake()->createWithContent('x.pdf', 'not a pdf'), 'signed_by_name' => 'A Vendor', 'signed_on' => '2024-05-01'])
        ->assertSessionHasErrors('file');
    $this->post("/w9-forms/{$uuid}/signed-copy", ['file' => $scan, 'signed_by_name' => 'A Vendor', 'signed_on' => '2024-05-01'])
        ->assertSessionHasNoErrors()
        ->assertRedirect("/w9-forms/{$uuid}");

    expect(W9Form::query()->firstOrFail()->signed_by_name)->toBe('A Vendor');
});

it('sends the form as an uncached attachment', function (): void {
    $uuid = webDraft($this->signer);

    $this->get("/w9-forms/{$uuid}/pdf")
        ->assertOk()
        ->assertHeader('Content-Type', 'application/pdf')
        ->assertHeader('Content-Disposition', 'attachment; filename="w-9-v1-draft.pdf"')
        ->assertHeader('Cache-Control', 'no-store, private');
});
