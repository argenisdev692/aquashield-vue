<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use Modules\TaxDocuments\Enums\W9Status;
use Modules\TaxDocuments\Models\W9Form;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * A row of a payee's version history: which version, its state and who signed it
 * and when. What is written on the form is one visit away, on the form itself.
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class W9FormVersionData extends Data
{
    public function __construct(
        public string $uuid,
        public int $version,
        public W9Status $status,
        public ?string $signedByName,
        public ?string $signedOn,
        public ?string $createdAt,
    ) {}

    /** Needs only the `W9Form::VERSION_COLUMNS`. */
    public static function fromModel(W9Form $form): self
    {
        return new self(
            uuid: $form->uuid,
            version: $form->version,
            status: $form->status,
            signedByName: $form->signed_by_name,
            // The date printed on the form, for a client to show as it is.
            signedOn: $form->signed_at?->toImmutable()->setTimezone(W9Form::timezone())->toDateString(),
            createdAt: $form->created_at?->toIso8601String(),
        );
    }
}
