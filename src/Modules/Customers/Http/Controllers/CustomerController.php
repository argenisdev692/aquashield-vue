<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Response as InertiaResponse;
use Modules\Customers\Actions\SaveCustomerAction;
use Modules\Customers\Data\CustomerCollectionData;
use Modules\Customers\Data\CustomerDetailData;
use Modules\Customers\Data\CustomerFilterData;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Http\Requests\BulkDeleteCustomersRequest;
use Modules\Customers\Http\Requests\BulkRestoreCustomersRequest;
use Modules\Customers\Http\Requests\StoreCustomerRequest;
use Modules\Customers\Http\Requests\UpdateCustomerRequest;
use Modules\Customers\Models\Customer;
use Shared\Application\DTOs\BulkUuidsData;
use Shared\Domain\Enums\Permission;

/** Inertia transport of the customers. Every route sits behind its permission; customers are office-wide. */
final readonly class CustomerController
{
    public function index(Request $request): InertiaResponse
    {
        $actor = $this->actor($request);
        $filters = CustomerFilterData::forTableQuery($request->query());

        $page = Customer::query()
            ->listFor($filters)
            ->withListRelations()
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);

        return inertia('Customers/Index', [
            'customers' => CustomerCollectionData::fromPaginator($page),
            'filters' => $filters,
            'canCreate' => $this->can($actor, Permission::CreateCustomer),
            'canView' => $this->can($actor, Permission::ViewCustomer),
            'canUpdate' => $this->can($actor, Permission::UpdateCustomer),
            'canDelete' => $this->can($actor, Permission::DeleteCustomer),
            'canRestore' => $this->can($actor, Permission::RestoreCustomer),
            'canBulkDelete' => $this->can($actor, Permission::BulkDeleteCustomer),
            'canBulkRestore' => $this->can($actor, Permission::BulkRestoreCustomer),
            'canExport' => $this->can($actor, Permission::ExportCustomer),
        ]);
    }

    public function create(): InertiaResponse
    {
        return inertia('Customers/Create');
    }

    public function store(StoreCustomerRequest $request, SaveCustomerAction $save): RedirectResponse
    {
        $customer = $save->execute($this->actor($request), $request->fields());

        return to_route('customers.show', ['uuid' => $customer->uuid])->with('status', 'Customer created.');
    }

    /** Includes deleted customers: the screen offers to restore them. */
    public function show(Request $request, string $uuid): InertiaResponse
    {
        $actor = $this->actor($request);
        $customer = Customer::query()->findByUuid($uuid, withTrashed: true);
        $active = $customer->deleted_at === null;

        return inertia('Customers/Show', [
            'customer' => CustomerDetailData::fromModel($customer),
            'roles' => PropertyRole::options(),
            'canUpdate' => $active && $this->can($actor, Permission::UpdateCustomer),
            'canDelete' => $active && $this->can($actor, Permission::DeleteCustomer),
            'canRestore' => ! $active && $this->can($actor, Permission::RestoreCustomer),
            // Naming a property takes the right to see properties, and picking one the right to list them.
            'canLinkProperties' => $active
                && $this->can($actor, Permission::UpdateCustomer)
                && $this->can($actor, Permission::ViewProperty)
                && $this->can($actor, Permission::ViewAnyProperty),
            'canCreateProperty' => $active && $this->can($actor, Permission::UpdateCustomer) && $this->can($actor, Permission::CreateProperty),
        ]);
    }

    public function edit(string $uuid): InertiaResponse
    {
        return inertia('Customers/Edit', [
            'customer' => CustomerDetailData::fromModel(Customer::query()->findByUuid($uuid)),
        ]);
    }

    public function update(UpdateCustomerRequest $request, SaveCustomerAction $save, string $uuid): RedirectResponse
    {
        $customer = $save->execute($this->actor($request), $request->fields(), $uuid);

        return to_route('customers.show', ['uuid' => $customer->uuid])->with('status', 'Customer updated.');
    }

    public function destroy(string $uuid): RedirectResponse
    {
        if (Customer::query()->deleteEach([$uuid]) === 0) {
            abort(404);
        }

        return back()->with('status', 'Customer deleted.');
    }

    public function restore(string $uuid): RedirectResponse
    {
        if (Customer::query()->restoreEach([$uuid]) === 0) {
            abort(404);
        }

        return back()->with('status', 'Customer restored.');
    }

    public function bulkDelete(BulkDeleteCustomersRequest $request): RedirectResponse
    {
        $affected = Customer::query()->deleteEach(BulkUuidsData::from($request->validated())->uuids);

        return back()->with('status', $this->summary($affected, 'deleted'));
    }

    public function bulkRestore(BulkRestoreCustomersRequest $request): RedirectResponse
    {
        $affected = Customer::query()->restoreEach(BulkUuidsData::from($request->validated())->uuids);

        return back()->with('status', $this->summary($affected, 'restored'));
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
        return $affected.' '.($affected === 1 ? 'customer' : 'customers').' '.$verb.'.';
    }
}
