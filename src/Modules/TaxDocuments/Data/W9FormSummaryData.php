<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use Modules\TaxDocuments\Enums\W9Status;
use Modules\TaxDocuments\Models\W9Form;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * What a list shows of a form: which one, its state and when it was signed. The
 * names, the address and the number are on the form itself, one visit away.
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class W9FormSummaryData extends Data
{
    public function __construct(
        public string $uuid,
        public int $version,
        public W9Status $status,
        public ?string $signedOn,
    ) {}

    /** Needs only the `W9Form::SUMMARY_COLUMNS`. */
    public static function fromModel(W9Form $form): self
    {
        return new self(
            uuid: $form->uuid,
            version: $form->version,
            status: $form->status,
            // The date printed on the form, for a client to show as it is.
            signedOn: $form->signed_at?->toImmutable()->setTimezone(W9Form::timezone())->toDateString(),
        );
    }
}
