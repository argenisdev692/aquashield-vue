<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Http\Controllers;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Inertia\Response as InertiaResponse;
use Modules\TaxDocuments\Actions\DeleteW9DraftAction;
use Modules\TaxDocuments\Actions\DownloadW9Action;
use Modules\TaxDocuments\Actions\SaveW9DraftAction;
use Modules\TaxDocuments\Actions\SignW9Action;
use Modules\TaxDocuments\Data\TaxPayeeRefData;
use Modules\TaxDocuments\Data\W9CertificationData;
use Modules\TaxDocuments\Data\W9FormAbilitiesData;
use Modules\TaxDocuments\Data\W9FormData;
use Modules\TaxDocuments\Http\Requests\SignW9Request;
use Modules\TaxDocuments\Http\Requests\UploadSignedW9Request;
use Modules\TaxDocuments\Http\Requests\W9DraftRequest;
use Modules\TaxDocuments\Models\W9Form;

/**
 * Inertia transport of the form screens. Every write is the action and the
 * policy the API already uses; only the answer differs.
 */
final readonly class W9FormController
{
    public function show(Request $request, string $uuid): InertiaResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('view', $form);
        $actor = $this->actor($request);
        $abilities = W9FormAbilitiesData::forUser($actor, $form);

        return inertia('W9Forms/Show', [
            ...$this->props($form),
            'abilities' => $abilities,
            // What the signer reads, only for the one who may sign.
            'certification' => $abilities->canSignOnScreen ? W9CertificationData::forForm($form) : null,
            'signerName' => $actor->name,
            // The day a paper signature is dated against: the company's, as the server checks it.
            'today' => CarbonImmutable::now(W9Form::timezone())->toDateString(),
        ]);
    }

    public function edit(string $uuid): InertiaResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('update', $form);

        return inertia('W9Forms/Edit', $this->props($form));
    }

    public function update(W9DraftRequest $request, SaveW9DraftAction $save, string $uuid): RedirectResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('update', $form);
        $save->update($form, $request->validated(), $this->actor($request));

        return to_route('w9-forms.show', ['uuid' => $uuid])->with('status', 'Draft saved.');
    }

    public function destroy(DeleteW9DraftAction $delete, string $uuid): RedirectResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('delete', $form);
        $delete->execute($form);

        return to_route('tax-payees.show', ['uuid' => $form->payee->uuid])->with('status', 'Draft deleted.');
    }

    public function sign(SignW9Request $request, SignW9Action $sign, string $uuid): RedirectResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('signOnScreen', $form);
        $sign->electronically(
            $form,
            $request->string('signature_image')->value(),
            $this->actor($request),
            $request->ip(),
            $request->userAgent(),
            $request->string('draft_fingerprint')->value(),
        );

        return to_route('w9-forms.show', ['uuid' => $uuid])->with('status', 'Form signed.');
    }

    public function uploadSignedCopy(UploadSignedW9Request $request, SignW9Action $sign, string $uuid): RedirectResponse
    {
        $form = $this->find($uuid);
        Gate::authorize('fileSignedCopy', $form);

        $scan = $request->file('file');
        abort_unless($scan instanceof UploadedFile, 422);

        $sign->fromScan(
            $form,
            $scan,
            $request->string('signed_by_name')->value(),
            $request->signedOn(),
            $this->actor($request),
        );

        return to_route('w9-forms.show', ['uuid' => $uuid])->with('status', 'Signed copy filed.');
    }

    /** The completed form prints the full number, so it is never cached. */
    public function pdf(Request $request, DownloadW9Action $download, string $uuid): Response
    {
        $form = $this->find($uuid);
        Gate::authorize('download', $form);
        $document = $download->execute($form, $this->actor($request));

        return new Response($document['pdf'], 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$document['filename'].'"',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    /** @return array{form: W9FormData, payee: TaxPayeeRefData} */
    private function props(W9Form $form): array
    {
        return [
            'form' => W9FormData::fromModel($form),
            'payee' => TaxPayeeRefData::fromModel($form->payee),
        ];
    }

    private function find(string $uuid): W9Form
    {
        return W9Form::query()
            ->with('payee:id,uuid,kind,display_name')
            ->where('uuid', $uuid)
            ->firstOrFail();
    }

    private function actor(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        return $user;
    }
}
