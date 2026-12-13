<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers\Api;

use App\Models\User;
use Dedoc\Scramble\Attributes\PathParameter;
use Dedoc\Scramble\Attributes\Response as OpenApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Customers\Actions\SetCustomerPropertyRoleAction;
use Modules\Customers\Actions\UnlinkCustomerPropertyAction;
use Modules\Customers\Data\CustomerDetailData;
use Modules\Customers\Http\Requests\SetPropertyRoleRequest;
use Modules\Customers\Models\Customer;

/** Sanctum JSON surface of the link between a customer and a property. */
final readonly class CustomerPropertyController
{
    /**
     * Links the customer to the property, or changes the part they play. Repeating it is harmless. A property has one
     * `owner`: naming a second answers 422, unless the current owner was deleted.
     */
    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[PathParameter('property', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Customer or property not found, or deleted', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Unknown role, or the property already has an owner', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function update(
        SetPropertyRoleRequest $request,
        SetCustomerPropertyRoleAction $setRole,
        string $uuid,
        string $property,
    ): JsonResponse {
        $setRole->execute($this->actor($request), $uuid, $property, $request->role());

        return response()->json(CustomerDetailData::fromModel(Customer::query()->findByUuid($uuid)));
    }

    /** Removes the link only. Neither the customer nor the property is deleted. */
    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[PathParameter('property', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Customer, property or link not found', type: 'array{message: string}')]
    public function destroy(Request $request, UnlinkCustomerPropertyAction $unlink, string $uuid, string $property): JsonResponse
    {
        $customer = $unlink->execute($this->actor($request), $uuid, $property);

        return response()->json(CustomerDetailData::fromModel($customer));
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
