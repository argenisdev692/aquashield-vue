<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use App\Models\User;
use Modules\TaxDocuments\Models\W9Form;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * What one user may do with one form: the policy's answers, for a screen to
 * show or hide a control. The policy still decides every request.
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class W9FormAbilitiesData extends Data
{
    public function __construct(
        public string $uuid,
        public bool $canUpdate,
        public bool $canDelete,
        public bool $canDownload,
        public bool $canSignOnScreen,
        public bool $canFileSignedCopy,
    ) {}

    /** Needs `payee` loaded: the policy reads its kind. */
    public static function forUser(User $user, W9Form $form): self
    {
        return new self(
            uuid: $form->uuid,
            canUpdate: $user->can('update', $form),
            canDelete: $user->can('delete', $form),
            canDownload: $user->can('download', $form),
            canSignOnScreen: $user->can('signOnScreen', $form),
            canFileSignedCopy: $user->can('fileSignedCopy', $form),
        );
    }
}
