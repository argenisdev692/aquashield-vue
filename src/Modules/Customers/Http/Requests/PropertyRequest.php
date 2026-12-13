<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Modules\Customers\Enums\PropertyRole;
use Shared\Domain\Enums\Permission;

/**
 * The create and update requests share one write contract. A subclass only says which one it is: the OpenAPI
 * generator reads the rules without a route.
 */
abstract class PropertyRequest extends FormRequest
{
    /** The columns a property form writes. */
    private const array FIELDS = ['address', 'address_2', 'city', 'state', 'zip_code', 'country', 'latitude', 'longitude'];

    /**
     * USPS codes: the 50 states, DC and the territories. The zip rule is already US-only, and a free-text state
     * ("fl", "Florida") would split the state filter and the data behind it.
     */
    private const array STATES = [
        'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY',
        'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH',
        'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
        'AS', 'GU', 'MP', 'PR', 'VI',
    ];

    abstract protected function creating(): bool;

    /**
     * Linking a customer on create changes that customer, so it takes the right to update customers too.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        if (! $this->creating()) {
            return $user->can(Permission::UpdateProperty->value);
        }

        return $user->can(Permission::CreateProperty->value)
            && (! $this->filled('customer_uuid') || $user->can(Permission::UpdateCustomer->value));
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $rules = [
            'address' => ['required', 'string', 'max:255'],
            'address_2' => ['nullable', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:100'],
            'state' => ['required', 'string', Rule::in(self::STATES)],
            'zip_code' => ['required', 'string', 'regex:/^\d{5}(-\d{4})?$/'],
            // The column is NOT NULL: a create without one becomes US (below), an update may leave it out but not blank it.
            'country' => $this->creating() ? ['nullable', 'string', 'max:60'] : ['sometimes', 'required', 'string', 'max:60'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
        ];

        if (! $this->creating()) {
            return $rules;
        }

        return [
            ...$rules,
            // Optional: the customer this property is registered for, linked in the same transaction.
            'customer_uuid' => ['nullable', 'uuid', Rule::exists('customers', 'uuid')->whereNull('deleted_at')],
            'role' => ['nullable', 'required_with:customer_uuid', Rule::enum(PropertyRole::class)],
        ];
    }

    /** @return array<string, string|float|null> */
    public function fields(): array
    {
        /** @var array<string, string|float|null> */
        return $this->safe()->only(self::FIELDS);
    }

    public function customerUuid(): ?string
    {
        $uuid = $this->safe()->input('customer_uuid');

        return is_string($uuid) ? $uuid : null;
    }

    public function role(): ?PropertyRole
    {
        $role = $this->safe()->input('role');

        return is_string($role) ? PropertyRole::tryFrom($role) : null;
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['state.in' => 'Use the two-letter state code, for example FL.'];
    }

    /** Collapses stray whitespace and upper-cases the state; a property without a country is a US one. */
    protected function prepareForValidation(): void
    {
        $clean = [];

        foreach (['address', 'address_2', 'city', 'state', 'zip_code', 'country'] as $field) {
            if (! $this->has($field)) {
                continue;
            }

            $value = $this->input($field);
            $text = is_string($value) ? Str::squish($value) : $value;
            $clean[$field] = $text === '' ? null : $text;
        }

        if (is_string($clean['state'] ?? null)) {
            $clean['state'] = Str::upper($clean['state']);
        }

        if ($this->creating() && ! isset($clean['country'])) {
            $clean['country'] = 'US';
        }

        $this->merge($clean);
    }
}
