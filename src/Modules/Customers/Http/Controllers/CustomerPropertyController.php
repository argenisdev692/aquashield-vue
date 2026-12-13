<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Modules\Customers\Actions\SetCustomerPropertyRoleAction;
use Modules\Customers\Actions\UnlinkCustomerPropertyAction;
use Modules\Customers\Data\LinkOptionData;
use Modules\Customers\Http\Requests\LinkOptionsRequest;
use Modules\Customers\Http\Requests\SetPropertyRoleRequest;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;

/** Inertia transport of the link between a customer and a property. The one place a link is written. */
final readonly class CustomerPropertyController
{
    public function update(
        SetPropertyRoleRequest $request,
        SetCustomerPropertyRoleAction $setRole,
        string $uuid,
        string $property,
    ): RedirectResponse {
        $setRole->execute($this->actor($request), $uuid, $property, $request->role());

        return back()->with('status', 'Property linked.');
    }

    public function destroy(Request $request, UnlinkCustomerPropertyAction $unlink, string $uuid, string $property): RedirectResponse
    {
        $unlink->execute($this->actor($request), $uuid, $property);

        return back()->with('status', 'Property unlinked.');
    }

    /** The properties this customer could be linked to. */
    public function propertyOptions(LinkOptionsRequest $request, string $uuid): JsonResponse
    {
        Customer::query()->where('uuid', $uuid)->firstOrFail(['uuid']);

        return response()->json([
            'options' => Property::query()->linkableTo($uuid, $request->term())->map(LinkOptionData::fromProperty(...))->values(),
        ]);
    }

    /** The customers this property could be given. */
    public function customerOptions(LinkOptionsRequest $request, string $uuid): JsonResponse
    {
        Property::query()->where('uuid', $uuid)->firstOrFail(['uuid']);

        return response()->json([
            'options' => Customer::query()->linkableTo($uuid, $request->term())->map(LinkOptionData::fromCustomer(...))->values(),
        ]);
    }

    private function actor(Request $request): User
    {
        $actor = $request->user();

        if (! $actor instanceof User) {
            abort(401);
        }

        return $actor;
    }
}
