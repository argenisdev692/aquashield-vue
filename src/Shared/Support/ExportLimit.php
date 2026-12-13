<?php

declare(strict_types=1);

namespace Shared\Support;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Per-format export ceilings.
 *
 * CSV/XLSX stream through `simple-excel`, so 10 000 rows stay memory-flat.
 * PDF is rendered in-request by dompdf, whose memory grows much faster than the
 * row count: measured on an eight column table, 500 rows take about 200 MB, 1 000
 * about 600 MB and 1 500 more than 1 GB, against the 512 MB of `docker/php.ini`.
 * A higher ceiling needs the export moved to a queued job.
 */
final class ExportLimit
{
    public const int TABULAR = 10_000;

    public const int PDF = 500;

    public static function for(string $format): int
    {
        return $format === 'pdf' ? self::PDF : self::TABULAR;
    }

    /**
     * Return the format ceiling or abort with a 422 before any row is streamed.
     * Keeping the decision here makes the cap testable without a ten-thousand
     * row fixture.
     */
    public static function ensureWithin(int $rows, string $format): int
    {
        $limit = self::for($format);

        if ($rows > $limit) {
            throw new HttpException(
                422,
                'The '.$format.' export is limited to '.$limit.' rows. Narrow the filters.',
            );
        }

        return $limit;
    }
}
