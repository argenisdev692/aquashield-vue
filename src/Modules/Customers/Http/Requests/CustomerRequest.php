<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Modules\Customers\Support\PhoneText;
use Shared\Domain\Enums\Permission;
use Shared\Domain\Services\UsPhoneNormalizer;

/**
 * The create and update requests share one write contract. A subclass only says which one it is: the OpenAPI
 * generator reads the rules without a route.
 */
abstract class CustomerRequest extends FormRequest
{
    /** What is stored: E.164, a plus and 10 to 15 digits. `prepareForValidation()` brings every accepted input to it. */
    private const string PHONE = '/^\+[1-9]\d{9,14}$/';

    /** The columns a customer form writes. */
    private const array FIELDS = ['first_name', 'last_name', 'email', 'cell_phone', 'home_phone', 'occupation'];

    abstract protected function creating(): bool;

    public function authorize(): bool
    {
        $permission = $this->creating() ? Permission::CreateCustomer : Permission::UpdateCustomer;

        return $this->user()?->can($permission->value) ?? false;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $current = $this->route('uuid');

        return [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['nullable', 'string', 'max:100'],
            // A customer needs one way to be reached.
            'email' => [
                'nullable', 'required_without_all:cell_phone,home_phone', 'string', 'email:rfc', 'max:255',
                Rule::unique('customers', 'email')->whereNull('deleted_at')->ignore(is_string($current) ? $current : null, 'uuid'),
            ],
            'cell_phone' => ['nullable', 'required_without_all:email,home_phone', 'string', 'max:20', 'regex:'.self::PHONE],
            'home_phone' => ['nullable', 'required_without_all:email,cell_phone', 'string', 'max:20', 'regex:'.self::PHONE],
            'occupation' => ['nullable', 'string', 'max:100'],
        ];
    }

    /** @return array<string, string|null> */
    public function fields(): array
    {
        /** @var array<string, string|null> */
        return $this->safe()->only(self::FIELDS);
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        $message = 'Enter a US number with its area code, or an international one starting with + and the country code.';

        return ['cell_phone.regex' => $message, 'home_phone.regex' => $message];
    }

    /**
     * Collapses stray whitespace, lower-cases the email and gives both phones the one stored shape: a US number
     * becomes +1XXXXXXXXXX, an international one keeps its plus and loses its spaces and punctuation. Anything else
     * is left as typed, so the rule refuses it instead of the database keeping it.
     */
    protected function prepareForValidation(): void
    {
        $clean = [];

        foreach (self::FIELDS as $field) {
            if (! $this->has($field)) {
                continue;
            }

            $value = $this->input($field);
            $text = is_string($value) ? Str::squish($value) : $value;
            $clean[$field] = $text === '' ? null : $text;
        }

        if (is_string($clean['email'] ?? null)) {
            $clean['email'] = Str::lower($clean['email']);
        }

        foreach (['cell_phone', 'home_phone'] as $phone) {
            if (is_string($clean[$phone] ?? null) && PhoneText::matches($clean[$phone])) {
                $normalized = UsPhoneNormalizer::normalize($clean[$phone]);
                $clean[$phone] = str_starts_with($normalized, '+')
                    ? '+'.PhoneText::digits($normalized)
                    : $normalized;
            }
        }

        $this->merge($clean);
    }
}
