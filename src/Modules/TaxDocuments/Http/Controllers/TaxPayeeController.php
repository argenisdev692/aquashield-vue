<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Response as InertiaResponse;
use Modules\TaxDocuments\Actions\CreateTaxPayeeAction;
use Modules\TaxDocuments\Actions\RenameTaxPayeeAction;
use Modules\TaxDocuments\Actions\SaveW9DraftAction;
use Modules\TaxDocuments\Data\TaxPayeeCollectionData;
use Modules\TaxDocuments\Data\TaxPayeeData;
use Modules\TaxDocuments\Data\TaxPayeeFilterData;
use Modules\TaxDocuments\Data\W9FormAbilitiesData;
use Modules\TaxDocuments\Data\W9FormData;
use Modules\TaxDocuments\Enums\PayeeKind;
use Modules\TaxDocuments\Http\Requests\StoreTaxPayeeRequest;
use Modules\TaxDocuments\Http\Requests\UpdateTaxPayeeRequest;
use Modules\TaxDocuments\Http\Requests\W9DraftRequest;
use Modules\TaxDocuments\Models\TaxPayee;
use Modules\TaxDocuments\Models\W9Form;
use Shared\Domain\Enums\Permission;
use Shared\Support\Pagination;

/** Inertia transport of the payee screens. The rules live in the actions and the policy. */
final readonly class TaxPayeeController
{
    public function index(Request $request): InertiaResponse
    {
        $actor = $this->actor($request);
        $filters = $this->filters($request);

        $page = TaxPayee::query()
            ->with('currentForm:'.W9Form::DATA_COLUMNS)
            ->matching($filters)
            ->orderBy('display_name')
            ->orderBy('id')
            ->paginate($filters->perPage, page: $filters->page);

        return inertia('TaxPayees/Index', [
            'payees' => TaxPayeeCollectionData::fromPaginator($page),
            'filters' => $filters,
            'canCreate' => $actor->can(Permission::CreateTaxDocument->value),
            'canView' => $actor->can(Permission::ViewTaxDocument->value),
        ]);
    }

    public function store(StoreTaxPayeeRequest $request, CreateTaxPayeeAction $create): RedirectResponse
    {
        $payee = $create->execute(
            PayeeKind::from($request->string('kind')->value()),
            $request->validated('display_name'),
            $request->validated('user_uuid'),
        );

        return to_route('tax-payees.show', ['uuid' => $payee->uuid])->with('status', 'Payee created.');
    }

    /** The payee with every version, and what this user may do with each. */
    public function show(Request $request, string $uuid): InertiaResponse
    {
        $actor = $this->actor($request);
        $payee = TaxPayee::query()->with('currentForm:'.W9Form::DATA_COLUMNS)->where('uuid', $uuid)->firstOrFail();
        $forms = $payee->forms()->orderByDesc('version')->get();
        // The policy reads the payee's kind: set it, so no row loads it again.
        $forms->each(static fn (W9Form $form): W9Form => $form->setRelation('payee', $payee));

        return inertia('TaxPayees/Show', [
            'payee' => new TaxPayeeData(
                uuid: $payee->uuid,
                kind: $payee->kind,
                displayName: $payee->display_name,
                currentForm: $payee->currentForm === null ? null : W9FormData::fromModel($payee->currentForm),
                forms: array_values($forms->map(static fn (W9Form $form): W9FormData => W9FormData::fromModel($form))->all()),
            ),
            'formAbilities' => array_values($forms->map(static fn (W9Form $form): W9FormAbilitiesData => W9FormAbilitiesData::forUser($actor, $form))->all()),
            'canCreate' => $actor->can(Permission::CreateTaxDocument->value),
            'canUpdate' => $actor->can(Permission::UpdateTaxDocument->value),
        ]);
    }

    public function update(UpdateTaxPayeeRequest $request, RenameTaxPayeeAction $rename, string $uuid): RedirectResponse
    {
        $rename->execute($this->find($uuid), $request->string('display_name')->value(), $this->actor($request));

        return back()->with('status', 'Payee renamed.');
    }

    /** Starts the next version of this payee's W-9, as a copy of the signed one. */
    public function storeForm(W9DraftRequest $request, SaveW9DraftAction $save, string $uuid): RedirectResponse
    {
        $form = $save->create($this->find($uuid), $request->validated(), $this->actor($request));

        return to_route('w9-forms.edit', ['uuid' => $form->uuid])->with('status', 'Draft started.');
    }

    /** The table sends `filter[kind]`; the contract reads `kind`. */
    private function filters(Request $request): TaxPayeeFilterData
    {
        $filter = $request->query('filter');
        $nested = is_array($filter) ? $filter : [];

        return TaxPayeeFilterData::validateAndCreate([
            'search' => $request->query('search'),
            'kind' => $nested['kind'] ?? null,
            'page' => $request->query('page', 1),
            'per_page' => $request->query('per_page', Pagination::DEFAULT_PER_PAGE),
        ]);
    }

    private function find(string $uuid): TaxPayee
    {
        return TaxPayee::query()->with('currentForm:'.W9Form::DATA_COLUMNS)->where('uuid', $uuid)->firstOrFail();
    }

    private function actor(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        return $user;
    }
}
