<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers\Api;

use App\Models\User;
use Dedoc\Scramble\Attributes\Parameter;
use Dedoc\Scramble\Attributes\PathParameter;
use Dedoc\Scramble\Attributes\Response as OpenApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\Customers\Actions\SavePropertyAction;
use Modules\Customers\Data\PropertyCollectionData;
use Modules\Customers\Data\PropertyDetailData;
use Modules\Customers\Data\PropertyFilterData;
use Modules\Customers\Http\Requests\BulkDeletePropertiesRequest;
use Modules\Customers\Http\Requests\BulkRestorePropertiesRequest;
use Modules\Customers\Http\Requests\StorePropertyRequest;
use Modules\Customers\Http\Requests\UpdatePropertyRequest;
use Modules\Customers\Models\Property;
use Shared\Application\DTOs\BulkUuidsData;
use Shared\Application\DTOs\CatalogBulkResultData;

/** Sanctum JSON surface of the properties. Same rules, data and permissions as the web. */
final readonly class PropertyController
{
    #[Parameter('query', 'search', type: 'string', description: 'Each of the first 6 words must match the address, unit, city or zip code.')]
    #[Parameter('query', 'state', type: 'string', description: 'Two-letter state code, in any case.')]
    #[Parameter('query', 'city', type: 'string', description: 'Part of the city name.')]
    #[Parameter('query', 'zip_code', type: 'string', description: 'Zip code as stored; five digits also match their ZIP+4 forms.')]
    #[Parameter('query', 'customer', type: 'string', format: 'uuid', description: 'Only the properties this customer is linked to.')]
    #[Parameter('query', 'date_from', type: 'string', format: 'date', description: 'Created on or after this UTC day.')]
    #[Parameter('query', 'date_to', type: 'string', format: 'date', description: 'Created on or before this UTC day.')]
    #[Parameter('query', 'trashed', type: 'boolean', default: false, description: 'Only deleted properties, ready to restore.')]
    #[Parameter('query', 'sort', type: 'string', default: '-created_at', description: 'One of: created_at, updated_at, address, city, state, zip_code; prefix - for descending.')]
    #[Parameter('query', 'page', type: 'integer', default: 1)]
    #[Parameter('query', 'per_page', type: 'integer', default: 15, description: 'Rows per page (1-100).')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function index(Request $request): JsonResponse
    {
        $filters = PropertyFilterData::forTableQuery($request->query());

        $page = Property::query()
            ->listFor($filters)
            ->withListRelations()
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);

        return response()->json(PropertyCollectionData::fromPaginator($page));
    }

    /**
     * A property is registered once: the same street, unit and zip code answer 422. Send `customer_uuid` and `role`
     * to link a customer to it in the same request.
     */
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error, or the address is already registered', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function store(StorePropertyRequest $request, SavePropertyAction $save): JsonResponse
    {
        $property = $save->execute(
            $this->actor($request),
            $request->fields(),
            customerUuid: $request->customerUuid(),
            role: $request->role(),
        );

        return response()->json(PropertyDetailData::fromModel($property), 201);
    }

    #[PathParameter('uuid', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found', type: 'array{message: string}')]
    public function show(string $uuid): JsonResponse
    {
        return response()->json(PropertyDetailData::fromModel(Property::query()->findByUuid($uuid, withTrashed: true)));
    }

    /** Coordinates are cleared when the address changes and the request sends none. */
    #[PathParameter('uuid', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or deleted', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error, or the address is already registered', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function update(UpdatePropertyRequest $request, SavePropertyAction $save, string $uuid): JsonResponse
    {
        return response()->json(PropertyDetailData::fromModel($save->execute($this->actor($request), $request->fields(), $uuid)));
    }

    #[PathParameter('uuid', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or already deleted', type: 'array{message: string}')]
    public function destroy(string $uuid): Response
    {
        if (Property::query()->deleteEach([$uuid]) === 0) {
            abort(404);
        }

        return response()->noContent();
    }

    /** A deleted property gives its address up, so restoring it fails with 422 if the address was registered again. */
    #[PathParameter('uuid', description: 'Property UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or not deleted', type: 'array{message: string}')]
    public function restore(string $uuid): JsonResponse
    {
        if (Property::query()->restoreEach([$uuid]) === 0) {
            abort(404);
        }

        return response()->json(PropertyDetailData::fromModel(Property::query()->findByUuid($uuid)));
    }

    /** Unknown and already deleted properties are skipped, not reported. */
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function bulkDelete(BulkDeletePropertiesRequest $request): JsonResponse
    {
        $affected = Property::query()->deleteEach(BulkUuidsData::from($request->validated())->uuids);

        return response()->json(new CatalogBulkResultData($affected));
    }

    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function bulkRestore(BulkRestorePropertiesRequest $request): JsonResponse
    {
        $affected = Property::query()->restoreEach(BulkUuidsData::from($request->validated())->uuids);

        return response()->json(new CatalogBulkResultData($affected));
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
