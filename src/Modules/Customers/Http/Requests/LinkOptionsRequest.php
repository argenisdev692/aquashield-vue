<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Shared\Domain\Enums\Permission;

/** The search of a link dialog. The routes add the `VIEW_ANY_*` of what is being listed. */
final class LinkOptionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can(Permission::UpdateCustomer->value) ?? false;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return ['search' => ['nullable', 'string', 'max:150']];
    }

    public function term(): ?string
    {
        $term = $this->safe()->input('search');

        return is_string($term) && $term !== '' ? $term : null;
    }
}
