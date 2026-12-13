<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Http\Requests;

use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Modules\TaxDocuments\Models\W9Form;
use Shared\Domain\Enums\Permission;

/** A form signed on paper and scanned. */
final class UploadSignedW9Request extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can(Permission::UpdateTaxDocument->value) ?? false;
    }

    /**
     * A scan is read whole to be encrypted, and again to be handed back: about 7.6 MB of memory for each MB
     * (measured, 2026-12-12), on top of the framework's 47 MB. 5 MB keeps a request well inside a 128 MB limit.
     */
    public const int MAX_SCAN_KILOBYTES = 5120;

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $isPdf = static function (string $attribute, mixed $value, Closure $fail): void {
            if (! $value instanceof UploadedFile || file_get_contents((string) $value->getRealPath(), length: 5) !== '%PDF-') {
                $fail('The :attribute must be a PDF.');
            }
        };

        return [
            'file' => ['required', 'file', 'extensions:pdf', 'mimetypes:application/pdf', 'max:'.self::MAX_SCAN_KILOBYTES, $isPdf],
            'signed_by_name' => ['required', 'string', 'max:255'],
            'signed_on' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.CarbonImmutable::now(W9Form::timezone())->toDateString()],
        ];
    }

    /** The day written on the paper, as the instant that day starts in the company's zone. */
    public function signedOn(): CarbonImmutable
    {
        return CarbonImmutable::parse($this->string('signed_on')->value(), W9Form::timezone())->startOfDay()->utc();
    }
}
