<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use Modules\TaxDocuments\Enums\PayeeKind;
use Modules\TaxDocuments\Models\TaxPayee;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** Which payee a screen is about: enough to name it and link back, nothing written on its forms. */
#[MapOutputName(SnakeCaseMapper::class)]
final class TaxPayeeRefData extends Data
{
    public function __construct(
        public string $uuid,
        public PayeeKind $kind,
        public string $displayName,
    ) {}

    public static function fromModel(TaxPayee $payee): self
    {
        return new self(uuid: $payee->uuid, kind: $payee->kind, displayName: $payee->display_name);
    }
}
