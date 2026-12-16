<?php

declare(strict_types=1);

namespace Modules\Customers\Actions;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Models\Customer;
use Shared\Domain\Ports\AuditPort;

/**
 * The only create and update path of a customer. The email is unique among the active customers: the request
 * checks it for a clear message, and the index is what holds when two requests race. The row and its audit entry
 * commit together.
 */
final readonly class SaveCustomerAction
{
    /** Kept out of the model log because they are personal data, so a change to one is audited by its name. */
    private const array CONTACT_FIELDS = ['email', 'cell_phone', 'home_phone'];

    public function __construct(private AuditPort $audit) {}

    /**
     * @param array<string, string|null> $fields validated, fillable columns only
     * @param string|null $uuid the customer to update; null creates one
     */
    public function execute(User $actor, array $fields, ?string $uuid = null): Customer
    {
        try {
            $saved = DB::transaction(function () use ($actor, $fields, $uuid): Customer {
                $customer = $uuid === null ? new Customer : Customer::query()->where('uuid', $uuid)->firstOrFail();

                if (! $customer->exists) {
                    // Server-owned: never mass assignable, never read from the payload.
                    $customer->created_by_id = (int) $actor->id;
                }

                $customer->fill($fields)->save();
                $this->auditContactChange($actor, $customer);

                return $customer;
            }, attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'This email already belongs to another customer.']);
        }

        return Customer::query()->findByUuid($saved->uuid);
    }

    /** Which contact fields an update changed, never their values. */
    private function auditContactChange(User $actor, Customer $customer): void
    {
        if ($customer->wasRecentlyCreated) {
            return;
        }

        $changed = array_values(array_filter(self::CONTACT_FIELDS, $customer->wasChanged(...)));

        if ($changed !== []) {
            $this->audit->log('customer.contact_changed', $customer, ['changed' => $changed], $actor, 'customers');
        }
    }
}
