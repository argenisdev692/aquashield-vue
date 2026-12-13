<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Customers\Enums\PropertyRole;
use Shared\Domain\Enums\Permission;

/** The part a customer plays on a property. The customer and the property are in the URL. */
final class SetPropertyRoleRequest extends FormRequest
{
    /** Changing a link changes the customer, and naming a property needs to be allowed to see it. */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null
            && $user->can(Permission::UpdateCustomer->value)
            && $user->can(Permission::ViewProperty->value);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'role' => ['required', Rule::enum(PropertyRole::class)],
        ];
    }

    public function role(): PropertyRole
    {
        return PropertyRole::from($this->safe()->string('role')->value());
    }
}
