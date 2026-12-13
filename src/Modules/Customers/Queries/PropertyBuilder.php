<?php

declare(strict_types=1);

namespace Modules\Customers\Queries;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Data\PropertyFilterData;
use Modules\Customers\Models\Property;
use Shared\Infrastructure\Persistence\AuditedBulkSoftDeletes;
use Shared\Support\SearchPattern;

/**
 * Every read and bulk write of properties. The list, the export and the detail read the same definition.
 *
 * @extends Builder<Property>
 */
final class PropertyBuilder extends Builder
{
    use AuditedBulkSoftDeletes {
        restoreEach as private restoreRows;
    }

    private const array SEARCH_COLUMNS = ['address', 'address_2', 'city', 'zip_code'];

    /** A picker shows a short list and asks to type more, never a page of them. */
    private const int LINK_OPTIONS_LIMIT = 10;

    private const string LINKED_RELATION = 'customers:customers.id,customers.uuid,customers.first_name,customers.last_name';

    private const array LIST_RELATIONS = ['user:id,uuid,first_name,last_name', self::LINKED_RELATION];

    /** The list and export query. Filters, search and order live here and nowhere else. */
    public function listFor(PropertyFilterData $filters): static
    {
        if ($filters->trashed) {
            $this->withoutGlobalScope(SoftDeletingScope::class)->whereNotNull($this->qualifyColumn('deleted_at'));
        }

        if ($filters->state !== null) {
            // Stored as the upper-case USPS code; a filter typed "fl" still finds it.
            $this->where($this->qualifyColumn('state'), Str::upper($filters->state));
        }

        if ($filters->zipCode !== null) {
            $this->matchingZip($filters->zipCode);
        }

        if ($filters->city !== null) {
            SearchPattern::apply($this, 'city', $filters->city);
        }

        if ($filters->customer !== null) {
            $customerUuid = $filters->customer;

            $this->whereHas('customers', static function (Builder $customer) use ($customerUuid): void {
                $customer->where('customers.uuid', $customerUuid);
            });
        }

        // Whole UTC days, both ends included, as a half-open range so the index is usable.
        if ($filters->dateFrom !== null) {
            $this->where($this->qualifyColumn('created_at'), '>=', CarbonImmutable::parse($filters->dateFrom, 'UTC')->startOfDay());
        }

        if ($filters->dateTo !== null) {
            $this->where($this->qualifyColumn('created_at'), '<', CarbonImmutable::parse($filters->dateTo, 'UTC')->startOfDay()->addDay());
        }

        foreach (SearchPattern::words($filters->search) as $word) {
            $this->where(static function (Builder $any) use ($word): void {
                foreach (self::SEARCH_COLUMNS as $column) {
                    $any->orWhere(static function (Builder $one) use ($column, $word): void {
                        SearchPattern::apply($one, $column, $word);
                    });
                }
            });
        }

        // The uuid breaks ties, so equal values never move between pages.
        $this->orderBy(ltrim($filters->sort, '-'), str_starts_with($filters->sort, '-') ? 'desc' : 'asc')
            ->orderBy('uuid');

        return $this;
    }

    /**
     * The properties a customer does not have yet, for their link dialog.
     *
     * @return Collection<int, Property>
     */
    public function linkableTo(string $customerUuid, ?string $search): Collection
    {
        return $this->listFor(new PropertyFilterData(search: $search, sort: 'address'))
            ->whereDoesntHave('customers', static function (Builder $customer) use ($customerUuid): void {
                $customer->where('customers.uuid', $customerUuid);
            })
            ->limit(self::LINK_OPTIONS_LIMIT)
            ->get(['id', 'uuid', 'address', 'address_2', 'city', 'state', 'zip_code']);
    }

    /** A five digit zip also finds the ZIP+4 forms of it; anything longer is matched as typed. */
    private function matchingZip(string $zip): void
    {
        $column = $this->qualifyColumn('zip_code');

        if (preg_match('/^\d{5}\z/', $zip) !== 1) {
            $this->where($column, $zip);

            return;
        }

        $this->where(static function (Builder $any) use ($column, $zip): void {
            $any->where($column, $zip)->orWhere($column, 'like', $zip.'-%');
        });
    }

    /**
     * A deleted property gave its address up. Restoring one whose address was registered again in the meantime
     * would break the unique index, so it is refused, and the whole batch with it.
     *
     * @param array<int, string> $uuids
     * @return int rows restored; unknown and active ids are skipped
     *
     * @throws ValidationException when a property's address is registered by an active one
     */
    public function restoreEach(array $uuids): int
    {
        try {
            return $this->restoreRows($uuids);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['uuids' => 'A property cannot be restored while another active property has the same address.']);
        }
    }

    /** One extra query per relation for the whole page, never one per row. */
    public function withListRelations(): static
    {
        return $this->with(self::LIST_RELATIONS);
    }

    /** The export prints the linked records, not who added the row. */
    public function withExportRelations(): static
    {
        return $this->with(self::LINKED_RELATION);
    }

    public function findByUuid(string $uuid, bool $withTrashed = false): Property
    {
        $query = clone $this;

        if ($withTrashed) {
            $query->withoutGlobalScope(SoftDeletingScope::class);
        }

        return $query->withListRelations()->where($this->qualifyColumn('uuid'), $uuid)->firstOrFail();
    }
}
