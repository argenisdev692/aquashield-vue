<?php

declare(strict_types=1);

namespace Modules\Customers\Queries;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Data\CustomerFilterData;
use Modules\Customers\Models\Customer;
use Modules\Customers\Support\PhoneText;
use Shared\Infrastructure\Persistence\AuditedBulkSoftDeletes;
use Shared\Support\SearchPattern;

/**
 * Every read and bulk write of customers. The list, the export and the detail read the same definition.
 *
 * @extends Builder<Customer>
 */
final class CustomerBuilder extends Builder
{
    use AuditedBulkSoftDeletes {
        restoreEach as private restoreRows;
    }

    private const array NAME_COLUMNS = ['first_name', 'last_name', 'email', 'occupation'];

    private const array PHONE_COLUMNS = ['cell_phone', 'home_phone'];

    /** A full US number without its country code, and the most digits E.164 allows. */
    private const int NATIONAL_DIGITS = 10;

    private const int MAX_PHONE_DIGITS = 15;

    /** A picker shows a short list and asks to type more, never a page of them. */
    private const int LINK_OPTIONS_LIMIT = 10;

    private const string LINKED_RELATION = 'properties:properties.id,properties.uuid,properties.address,properties.address_2,properties.city,properties.state,properties.zip_code';

    private const array LIST_RELATIONS = ['user:id,uuid,first_name,last_name', self::LINKED_RELATION];

    /** The list and export query. Filters, search and order live here and nowhere else. */
    public function listFor(CustomerFilterData $filters): static
    {
        if ($filters->trashed) {
            $this->withoutGlobalScope(SoftDeletingScope::class)->whereNotNull($this->qualifyColumn('deleted_at'));
        }

        if ($filters->property !== null) {
            $propertyUuid = $filters->property;

            $this->whereHas('properties', static function (Builder $property) use ($propertyUuid): void {
                $property->where('properties.uuid', $propertyUuid);
            });
        }

        // Whole UTC days, both ends included, as a half-open range so the index is usable.
        if ($filters->dateFrom !== null) {
            $this->where($this->qualifyColumn('created_at'), '>=', CarbonImmutable::parse($filters->dateFrom, 'UTC')->startOfDay());
        }

        if ($filters->dateTo !== null) {
            $this->where($this->qualifyColumn('created_at'), '<', CarbonImmutable::parse($filters->dateTo, 'UTC')->startOfDay()->addDay());
        }

        foreach (self::searchTerms($filters->search) as $word) {
            $this->matchingWord($word);
        }

        // The uuid breaks ties, so equal values never move between pages.
        $this->orderBy(ltrim($filters->sort, '-'), str_starts_with($filters->sort, '-') ? 'desc' : 'asc')
            ->orderBy('uuid');

        return $this;
    }

    /**
     * The customers a property does not have yet, for its link dialog.
     *
     * @return Collection<int, Customer>
     */
    public function linkableTo(string $propertyUuid, ?string $search): Collection
    {
        return $this->listFor(new CustomerFilterData(search: $search, sort: 'first_name'))
            ->whereDoesntHave('properties', static function (Builder $property) use ($propertyUuid): void {
                $property->where('properties.uuid', $propertyUuid);
            })
            ->limit(self::LINK_OPTIONS_LIMIT)
            ->get(['id', 'uuid', 'first_name', 'last_name', 'email', 'cell_phone', 'home_phone']);
    }

    /**
     * A deleted customer gave its email up. Restoring one whose email another active customer took in the meantime
     * would break the unique index, so it is refused, and the whole batch with it.
     *
     * @param array<int, string> $uuids
     * @return int rows restored; unknown and active ids are skipped
     *
     * @throws ValidationException when a customer's email is in use by an active one
     */
    public function restoreEach(array $uuids): int
    {
        try {
            return $this->restoreRows($uuids);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['uuids' => 'A customer cannot be restored while another active customer has the same email.']);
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

    public function findByUuid(string $uuid, bool $withTrashed = false): Customer
    {
        $query = clone $this;

        if ($withTrashed) {
            $query->withoutGlobalScope(SoftDeletingScope::class);
        }

        return $query->withListRelations()->where($this->qualifyColumn('uuid'), $uuid)->firstOrFail();
    }

    /**
     * The words of the search, except that a whole phone number written in parts ("+1 305 555 0101") is one term, its
     * digits: split into words, the "+1" would be looked for in the names and nothing would match.
     *
     * @return list<string>
     */
    private static function searchTerms(?string $search): array
    {
        $term = trim((string) $search);
        $digits = PhoneText::digits($term);

        $isOneNumber = PhoneText::matches($term)
            && strlen($digits) <= self::MAX_PHONE_DIGITS
            && (str_starts_with(ltrim($term, '('), '+') || strlen($digits) >= self::NATIONAL_DIGITS);

        return $isOneNumber ? [$digits] : SearchPattern::words($search);
    }

    /**
     * A word is a substring of the name, email or occupation. One that reads as a number is also compared by its
     * digits against the phones, which are stored as +1XXXXXXXXXX.
     */
    private function matchingWord(string $word): void
    {
        $digits = PhoneText::digits($word);
        $isNumber = strlen($digits) >= 3 && PhoneText::matches($word);

        $this->where(static function (Builder $any) use ($word, $digits, $isNumber): void {
            foreach (self::NAME_COLUMNS as $column) {
                $any->orWhere(static function (Builder $one) use ($column, $word): void {
                    SearchPattern::apply($one, $column, $word);
                });
            }

            foreach ($isNumber ? self::PHONE_COLUMNS : [] as $column) {
                $any->orWhere(static function (Builder $one) use ($column, $digits): void {
                    SearchPattern::apply($one, $column, $digits);
                });
            }
        });
    }
}
