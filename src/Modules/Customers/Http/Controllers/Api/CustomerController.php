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
use Modules\Customers\Actions\SaveCustomerAction;
use Modules\Customers\Data\CustomerCollectionData;
use Modules\Customers\Data\CustomerDetailData;
use Modules\Customers\Data\CustomerFilterData;
use Modules\Customers\Http\Requests\BulkDeleteCustomersRequest;
use Modules\Customers\Http\Requests\BulkRestoreCustomersRequest;
use Modules\Customers\Http\Requests\StoreCustomerRequest;
use Modules\Customers\Http\Requests\UpdateCustomerRequest;
use Modules\Customers\Models\Customer;
use Shared\Application\DTOs\BulkUuidsData;
use Shared\Application\DTOs\CatalogBulkResultData;

/** Sanctum JSON surface of the customers. Same rules, data and permissions as the web. */
final readonly class CustomerController
{
    #[Parameter('query', 'search', type: 'string', description: 'Each of the first 6 words must match the name, email or occupation; a word of digits may match the phones too. A whole phone number is one term, however it is spaced.')]
    #[Parameter('query', 'property', type: 'string', format: 'uuid', description: 'Only the customers linked to this property.')]
    #[Parameter('query', 'date_from', type: 'string', format: 'date', description: 'Created on or after this UTC day.')]
    #[Parameter('query', 'date_to', type: 'string', format: 'date', description: 'Created on or before this UTC day.')]
    #[Parameter('query', 'trashed', type: 'boolean', default: false, description: 'Only deleted customers, ready to restore.')]
    #[Parameter('query', 'sort', type: 'string', default: '-created_at', description: 'One of: created_at, updated_at, first_name, last_name, email; prefix - for descending.')]
    #[Parameter('query', 'page', type: 'integer', default: 1)]
    #[Parameter('query', 'per_page', type: 'integer', default: 15, description: 'Rows per page (1-100).')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function index(Request $request): JsonResponse
    {
        $filters = CustomerFilterData::forTableQuery($request->query());

        $page = Customer::query()
            ->listFor($filters)
            ->withListRelations()
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);

        return response()->json(CustomerCollectionData::fromPaginator($page));
    }

    /** At least one of `email`, `cell_phone` and `home_phone` is required. The email is unique among active customers. */
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function store(StoreCustomerRequest $request, SaveCustomerAction $save): JsonResponse
    {
        $customer = $save->execute($this->actor($request), $request->fields());

        return response()->json(CustomerDetailData::fromModel($customer), 201);
    }

    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found', type: 'array{message: string}')]
    public function show(string $uuid): JsonResponse
    {
        return response()->json(CustomerDetailData::fromModel(Customer::query()->findByUuid($uuid, withTrashed: true)));
    }

    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or deleted', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function update(UpdateCustomerRequest $request, SaveCustomerAction $save, string $uuid): JsonResponse
    {
        return response()->json(CustomerDetailData::fromModel($save->execute($this->actor($request), $request->fields(), $uuid)));
    }

    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or already deleted', type: 'array{message: string}')]
    public function destroy(string $uuid): Response
    {
        if (Customer::query()->deleteEach([$uuid]) === 0) {
            abort(404);
        }

        return response()->noContent();
    }

    #[PathParameter('uuid', description: 'Customer UUID.', type: 'string', format: 'uuid')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(404, 'Not found, or not deleted', type: 'array{message: string}')]
    public function restore(string $uuid): JsonResponse
    {
        if (Customer::query()->restoreEach([$uuid]) === 0) {
            abort(404);
        }

        return response()->json(CustomerDetailData::fromModel(Customer::query()->findByUuid($uuid)));
    }

    /** Unknown and already deleted customers are skipped, not reported. */
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function bulkDelete(BulkDeleteCustomersRequest $request): JsonResponse
    {
        $affected = Customer::query()->deleteEach(BulkUuidsData::from($request->validated())->uuids);

        return response()->json(new CatalogBulkResultData($affected));
    }

    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    #[OpenApiResponse(422, 'Validation error', type: 'array{message: string, errors: array<string, list<string>>}')]
    public function bulkRestore(BulkRestoreCustomersRequest $request): JsonResponse
    {
        $affected = Customer::query()->restoreEach(BulkUuidsData::from($request->validated())->uuids);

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
