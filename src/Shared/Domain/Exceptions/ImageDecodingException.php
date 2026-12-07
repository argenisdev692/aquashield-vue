<?php

declare(strict_types=1);

namespace Shared\Domain\Exceptions;

use RuntimeException;
use Throwable;

/**
 * The bytes are not an image the optimizer can decode and re-encode.
 *
 * Distinct from a storage failure: the input is at fault, so a caller reports a
 * validation error, not a server error.
 */
final class ImageDecodingException extends RuntimeException
{
    public static function unreadable(?Throwable $previous = null): self
    {
        return new self('The image could not be decoded safely.', previous: $previous);
    }
}
