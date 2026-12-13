<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\TaxDocuments\Models\W9Certification;
use Modules\TaxDocuments\Models\W9Form;

uses(RefreshDatabase::class);

/*
 * The model events refuse these writes first. Here they are made around the
 * models, with the query builder, which skips events: the database must refuse them too.
 */

/**
 * Each refused write in its own savepoint: PostgreSQL aborts the whole test
 * transaction on the first error otherwise.
 */
function w9Refused(Closure $write): Closure
{
    return static fn () => DB::transaction($write);
}

/** A form that was signed on screen, with its certification. */
function signedWithCertification(): array
{
    $form = W9Form::factory()->signed()->create();
    $certification = W9Certification::query()->create([
        'w9_form_id' => $form->id,
        'user_id' => User::factory()->create()->id,
        'signer_name' => 'Ada Lovelace',
        'wording' => 'Under penalties of perjury, I certify that:',
        'wording_sha256' => str_repeat('a', 64),
        'template_sha256' => str_repeat('b', 64),
        'document_sha256' => str_repeat('c', 64),
        'item_2_struck' => false,
        'accepted_at' => now(),
    ]);

    return [$form, $certification];
}

it('keeps a certification as it was written, whatever writes to it', function (): void {
    [, $certification] = signedWithCertification();
    $row = static fn () => DB::table('w9_certifications')->where('id', $certification->id);

    expect(w9Refused(fn () => $row()->update(['signer_name' => 'Somebody Else'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->update(['wording' => 'Nothing to certify.'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->delete()))->toThrow(QueryException::class)
        ->and(DB::table('w9_certifications')->where('id', $certification->id)->value('signer_name'))->toBe('Ada Lovelace');
});

it('keeps a signed form as it was signed, whatever writes to it', function (): void {
    [$form] = signedWithCertification();
    $row = static fn () => DB::table('w9_forms')->where('id', $form->id);

    expect(w9Refused(fn () => $row()->update(['name' => 'Changed'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->update(['tin' => 'ciphertext'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->update(['signed_copy_sha256' => str_repeat('0', 64)])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->update(['status' => 'draft'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->delete()))->toThrow(QueryException::class)
        ->and($form->fresh()->status->value)->toBe('signed');
});

it('still lets a signed form become history, and a draft be changed and deleted', function (): void {
    $signed = W9Form::factory()->signed()->create();
    $draft = W9Form::factory()->create();

    expect(DB::table('w9_forms')->where('id', $signed->id)->update(['status' => 'superseded', 'superseded_at' => now(), 'updated_at' => now()]))->toBe(1)
        ->and(DB::table('w9_forms')->where('id', $draft->id)->update(['name' => 'Edited']))->toBe(1)
        ->and(DB::table('w9_forms')->where('id', $draft->id)->delete())->toBe(1);

    // History stays history: nothing moves again, and it cannot be removed.
    expect(w9Refused(fn () => DB::table('w9_forms')->where('id', $signed->id)->update(['status' => 'signed'])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => DB::table('w9_forms')->where('id', $signed->id)->delete()))->toThrow(QueryException::class);
});

it('lets a closed form forget a creator who is deleted, and nobody else be put in their place', function (): void {
    $creator = User::factory()->create();
    $other = User::factory()->create();
    $form = W9Form::factory()->signed()->create(['created_by' => $creator->id]);
    $row = static fn () => DB::table('w9_forms')->where('id', $form->id);

    expect(w9Refused(fn () => $row()->update(['created_by' => $other->id])))->toThrow(QueryException::class)
        ->and($row()->value('created_by'))->toBe($creator->id);

    DB::table('users')->where('id', $creator->id)->delete();

    expect($row()->value('created_by'))->toBeNull()
        ->and(w9Refused(fn () => $row()->update(['created_by' => $other->id])))->toThrow(QueryException::class)
        ->and(w9Refused(fn () => $row()->update(['name' => 'Changed'])))->toThrow(QueryException::class);
});
