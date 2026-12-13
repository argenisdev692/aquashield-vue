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
use Modules\TaxDocuments\Support\W9Template;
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

/**
 * What the sign panel sends: the draft it showed and the signer's password.
 *
 * @param array<string, mixed> $overrides
 * @return array<string, mixed>
 */
function webSigning(string $uuid, array $overrides = []): array
{
    return [
        'signature_image' => WEB_SIGNATURE,
        'certification' => true,
        'certification_sha256' => W9CertificationWording::sha256(),
        'draft_fingerprint' => W9Form::query()->where('uuid', $uuid)->firstOrFail()->fingerprint(),
        'current_password' => 'password',
        ...$overrides,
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

    // The company is named by its company data; a vendor can be renamed.
    $company = TaxPayee::query()->firstOrFail()->uuid;
    $this->put("/tax-payees/{$company}", ['display_name' => 'Renamed Co'])->assertSessionHasErrors('display_name');
    expect(TaxPayee::query()->firstOrFail()->display_name)->toBe('Example Co');

    $this->post('/tax-payees', ['kind' => 'vendor', 'display_name' => 'Sample Vendor'])->assertRedirect();
    $vendor = TaxPayee::query()->where('kind', 'vendor')->firstOrFail()->uuid;
    $this->put("/tax-payees/{$vendor}", ['display_name' => ''])->assertSessionHasErrors('display_name');
    $this->put("/tax-payees/{$vendor}", ['display_name' => 'Renamed Vendor'])->assertSessionHasNoErrors()->assertSessionHas('status');
    expect(TaxPayee::query()->where('kind', 'vendor')->firstOrFail()->display_name)->toBe('Renamed Vendor');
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

// Each refused signature spends one of the five tries a minute, so the signature that is accepted is its own test.
it('gives the wording to the one who may sign, and refuses what is not the wording or the password', function (): void {
    $uuid = webDraft($this->signer);
    $wording = W9CertificationWording::sha256();

    $this->get("/w9-forms/{$uuid}")->assertInertia(fn (Assert $page) => $page
        ->where('abilities.can_sign_on_screen', true)
        ->where('certification.sha256', $wording)
        ->where('signerName', $this->signer->name)
        ->where('form.fingerprint', fn (string $fingerprint): bool => strlen($fingerprint) === 64));

    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid, ['certification_sha256' => 'stale']))
        ->assertSessionHasErrors('certification_sha256');
    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid, ['certification' => false]))
        ->assertSessionHasErrors('certification');
    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid, ['signed_by_name' => 'Someone Else']))
        ->assertSessionHasErrors('signed_by_name');
    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid, ['current_password' => 'not-the-password']))
        ->assertSessionHasErrors('current_password');
    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid, ['current_password' => '']))
        ->assertSessionHasErrors('current_password');
    expect(W9Form::query()->firstOrFail()->status->value)->toBe('draft');
});

it('signs on screen, and then freezes the form', function (): void {
    $uuid = webDraft($this->signer);

    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid))
        ->assertRedirect("/w9-forms/{$uuid}")
        ->assertSessionHas('status');

    expect(W9Form::query()->firstOrFail()->status->value)->toBe('signed');
    $this->get("/w9-forms/{$uuid}/edit")->assertForbidden();
    $this->put("/w9-forms/{$uuid}", ['name' => 'Changed'])->assertForbidden();
    $this->delete("/w9-forms/{$uuid}")->assertForbidden();
});

it('does not let an administrator sign for the company', function (): void {
    $uuid = webDraft($this->admin);

    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid))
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

it('keeps the number and the signature out of the input flashed back after a refusal', function (): void {
    $uuid = webDraft($this->signer);

    $this->put("/w9-forms/{$uuid}", ['city' => 'Houston', 'state' => 'TEXAS', 'tin_type' => 'ein', 'tin' => '00-0004321'])
        ->assertSessionHasErrors('state');

    expect(session()->getOldInput())->toHaveKey('city')
        ->not->toHaveKey('tin');

    $this->post("/w9-forms/{$uuid}/sign", ['signature_image' => WEB_SIGNATURE, 'certification' => true, 'certification_sha256' => 'stale'])
        ->assertSessionHasErrors('certification_sha256');

    expect(session()->getOldInput())->toHaveKey('certification')
        ->not->toHaveKey('signature_image');
});

it('tells the signer the form is not available, without signing or leaking where it lives', function (): void {
    $uuid = webDraft($this->signer);
    Storage::disk('r2_private')->delete(W9Template::STORAGE_KEY);

    $this->post("/w9-forms/{$uuid}/sign", webSigning($uuid))
        ->assertSessionHasErrors(['status' => 'The official W-9 form is not available right now. Ask an administrator to restore it.']);
    $this->get("/w9-forms/{$uuid}/pdf")->assertStatus(503);

    expect(W9Form::query()->firstOrFail()->status->value)->toBe('draft')
        ->and(TaxDocumentFixtures::signedFiles())->toBe([]);
});

it('hands each screen only what it shows of the other forms and of the payee', function (): void {
    $uuid = webDraft($this->signer);
    $payee = TaxPayee::query()->firstOrFail();
    // The form in force holds an address that only its own screen may carry.
    $signed = W9Form::factory()->for($payee, 'payee')->signed()->create([
        'version' => 2,
        'name' => 'Hidden Named Person',
        'address' => '9 Hidden Avenue',
        'signed_by_name' => 'Ada Lovelace',
    ]);

    $form = $this->get("/w9-forms/{$uuid}")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('payee.uuid', $payee->uuid)
        ->where('payee.display_name', $payee->display_name)
        ->missing('payee.current_form')
        ->missing('payee.forms')
        ->where('today', fn (string $day): bool => preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) === 1));
    $edit = $this->get("/w9-forms/{$uuid}/edit")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->missing('payee.current_form')
        ->missing('payee.forms'));
    $history = $this->get("/tax-payees/{$payee->uuid}")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('payee.forms', 2)
        ->where('payee.forms.0.uuid', $signed->uuid)
        ->where('payee.forms.0.signed_by_name', 'Ada Lovelace')
        ->missing('payee.current_form')
        ->missing('payee.forms.0.address')
        ->missing('payee.forms.0.name')
        ->missing('payee.forms.0.masked_tin')
        ->missing('payee.forms.0.fingerprint'));

    // Another form's address is on that form's screen alone.
    foreach ([$form, $edit, $history] as $response) {
        expect($response->getContent())->not->toContain('9 Hidden Avenue')->not->toContain('Hidden Named Person');
    }

    expect($history->getContent())->not->toContain('100 Sample Street');
});
