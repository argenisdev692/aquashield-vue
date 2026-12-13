<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Response as InertiaResponse;
use Modules\Customers\Actions\SavePropertyAction;
use Modules\Customers\Data\LinkOptionData;
use Modules\Customers\Data\PropertyCollectionData;
use Modules\Customers\Data\PropertyDetailData;
use Modules\Customers\Data\PropertyFilterData;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Http\Requests\BulkDeletePropertiesRequest;
use Modules\Customers\Http\Requests\BulkRestorePropertiesRequest;
use Modules\Customers\Http\Requests\StorePropertyRequest;
use Modules\Customers\Http\Requests\UpdatePropertyRequest;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Shared\Application\DTOs\BulkUuidsData;
use Shared\Domain\Enums\Permission;

/** Inertia transport of the properties. Every route sits behind its permission; properties are office-wide. */
final readonly class PropertyController
{
    public function index(Request $request): InertiaResponse
    {
        $actor = $this->actor($request);
        $filters = PropertyFilterData::forTableQuery($request->query());

        $page = Property::query()
            ->listFor($filters)
            ->withListRelations()
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);

        return inertia('Properties/Index', [
            'properties' => PropertyCollectionData::fromPaginator($page),
            'filters' => $filters,
            'canCreate' => $this->can($actor, Permission::CreateProperty),
            'canView' => $this->can($actor, Permission::ViewProperty),
            'canUpdate' => $this->can($actor, Permission::UpdateProperty),
            'canDelete' => $this->can($actor, Permission::DeleteProperty),
            'canRestore' => $this->can($actor, Permission::RestoreProperty),
            'canBulkDelete' => $this->can($actor, Permission::BulkDeleteProperty),
            'canBulkRestore' => $this->can($actor, Permission::BulkRestoreProperty),
            'canExport' => $this->can($actor, Permission::ExportProperty),
        ]);
    }

    /** `?customer={uuid}` registers the property for that customer, from their page. */
    public function create(Request $request): InertiaResponse
    {
        return inertia('Properties/Create', [
            'roles' => PropertyRole::options(),
            'customer' => $this->customerToLink($this->actor($request), $request->query('customer')),
            'googleMapsApiKey' => $this->mapsKey(),
        ]);
    }

    public function store(StorePropertyRequest $request, SavePropertyAction $save): RedirectResponse
    {
        $actor = $this->actor($request);
        $customerUuid = $request->customerUuid();
        $property = $save->execute($actor, $request->fields(), customerUuid: $customerUuid, role: $request->role());

        // Added from a customer's page: they go back to it, with the new property on it.
        $redirect = $customerUuid !== null && $this->can($actor, Permission::ViewCustomer)
            ? to_route('customers.show', ['uuid' => $customerUuid])
            : to_route('properties.show', ['uuid' => $property->uuid]);

        return $redirect->with('status', 'Property created.');
    }

    /** Includes deleted properties: the screen offers to restore them. */
    public function show(Request $request, string $uuid): InertiaResponse
    {
        $actor = $this->actor($request);
        $property = Property::query()->findByUuid($uuid, withTrashed: true);
        $active = $property->deleted_at === null;

        return inertia('Properties/Show', [
            'property' => PropertyDetailData::fromModel($property),
            'roles' => PropertyRole::options(),
            'canUpdate' => $active && $this->can($actor, Permission::UpdateProperty),
            'canDelete' => $active && $this->can($actor, Permission::DeleteProperty),
            'canRestore' => ! $active && $this->can($actor, Permission::RestoreProperty),
            // Linking is a change of the customer, made from the customer's side.
            'canLinkCustomers' => $active && $this->can($actor, Permission::UpdateCustomer) && $this->can($actor, Permission::ViewAnyCustomer),
        ]);
    }

    public function edit(string $uuid): InertiaResponse
    {
        return inertia('Properties/Edit', [
            'property' => PropertyDetailData::fromModel(Property::query()->findByUuid($uuid)),
            'googleMapsApiKey' => $this->mapsKey(),
        ]);
    }

    public function update(UpdatePropertyRequest $request, SavePropertyAction $save, string $uuid): RedirectResponse
    {
        $property = $save->execute($this->actor($request), $request->fields(), $uuid);

        return to_route('properties.show', ['uuid' => $property->uuid])->with('status', 'Property updated.');
    }

    public function destroy(string $uuid): RedirectResponse
    {
        if (Property::query()->deleteEach([$uuid]) === 0) {
            abort(404);
        }

        return back()->with('status', 'Property deleted.');
    }

    public function restore(string $uuid): RedirectResponse
    {
        if (Property::query()->restoreEach([$uuid]) === 0) {
            abort(404);
        }

        return back()->with('status', 'Property restored.');
    }

    public function bulkDelete(BulkDeletePropertiesRequest $request): RedirectResponse
    {
        $affected = Property::query()->deleteEach(BulkUuidsData::from($request->validated())->uuids);

        return back()->with('status', $this->summary($affected, 'deleted'));
    }

    public function bulkRestore(BulkRestorePropertiesRequest $request): RedirectResponse
    {
        $affected = Property::query()->restoreEach(BulkUuidsData::from($request->validated())->uuids);

        return back()->with('status', $this->summary($affected, 'restored'));
    }

    /** Null without the right to link, or to read who is being linked. */
    private function customerToLink(User $actor, mixed $uuid): ?LinkOptionData
    {
        if (! is_string($uuid) || ! Str::isUuid($uuid)) {
            return null;
        }

        if (! $this->can($actor, Permission::UpdateCustomer) || ! $this->can($actor, Permission::ViewCustomer)) {
            return null;
        }

        return LinkOptionData::fromCustomer(Customer::query()->findByUuid($uuid));
    }

    /** The browser key of Google Places: public by design, restricted by referrer in the console. */
    private function mapsKey(): string
    {
        return (string) config('services.google.maps_key', '');
    }

    private function can(User $actor, Permission $permission): bool
    {
        return $actor->can($permission->value);
    }

    private function actor(Request $request): User
    {
        $actor = $request->user();

        if (! $actor instanceof User) {
            abort(401);
        }

        return $actor;
    }

    private function summary(int $affected, string $verb): string
    {
        return $affected.' '.($affected === 1 ? 'property' : 'properties').' '.$verb.'.';
    }
}
