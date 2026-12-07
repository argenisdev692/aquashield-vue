<?php

declare(strict_types=1);

namespace Shared\Infrastructure\Image;

use Intervention\Image\Drivers\Gd\Driver as GdDriver;
use Intervention\Image\Format;
use Intervention\Image\ImageManager;
use Shared\Domain\Exceptions\ImageDecodingException;
use Shared\Domain\Ports\ImageOptimizerPort;
use Throwable;

/**
 * ImageOptimizerPort over Intervention Image with the GD driver.
 *
 * GD decodes the whole bitmap in memory (a 4096 x 4096 image is about 64 MB),
 * so callers keep their own pixel and byte limits in validation.
 */
final readonly class InterventionWebpOptimizer implements ImageOptimizerPort
{
    public function toWebp(string $binary, int $quality = 85): string
    {
        try {
            return (string) ImageManager::usingDriver(GdDriver::class)
                ->decodeBinary($binary)
                ->encodeUsingFormat(Format::WEBP, quality: clamp($quality, 1, 100), strip: true);
        } catch (Throwable $exception) {
            // The cause stays attached for the report; the message never carries input.
            throw ImageDecodingException::unreadable($exception);
        }
    }
}
