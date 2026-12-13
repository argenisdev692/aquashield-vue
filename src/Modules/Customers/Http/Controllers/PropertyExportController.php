<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Controllers;

use App\Models\User;
use Dedoc\Scramble\Attributes\Parameter;
use Dedoc\Scramble\Attributes\PathParameter;
use Dedoc\Scramble\Attributes\Response as OpenApiResponse;
use Generator;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\Customers\Data\PropertyFilterData;
use Modules\Customers\Exports\PropertyExportTransformer;
use Modules\Customers\Models\Property;
use Shared\Domain\Ports\AuditPort;
use Shared\Domain\Ports\ExportPort;
use Shared\Support\ExportLimit;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * CSV, XLSX and PDF of the property list, for the web and the API. It reads the same filter contract and the same
 * query as the list, so it can never drop a filter.
 */
final readonly class PropertyExportController
{
    public function __construct(
        private ExportPort $exporter,
        private AuditPort $audit,
    ) {}

    #[PathParameter('format', description: 'csv, xlsx or pdf.', type: 'string', example: 'csv')]
    #[Parameter('query', 'search', type: 'string')]
    #[Parameter('query', 'state', type: 'string')]
    #[Parameter('query', 'city', type: 'string')]
    #[Parameter('query', 'zip_code', type: 'string')]
    #[Parameter('query', 'customer', type: 'string', format: 'uuid')]
    #[Parameter('query', 'date_from', type: 'string', format: 'date')]
    #[Parameter('query', 'date_to', type: 'string', format: 'date')]
    #[Parameter('query', 'trashed', type: 'boolean', default: false)]
    #[Parameter('query', 'sort', type: 'string', default: '-created_at')]
    #[OpenApiResponse(200, 'CSV export', mediaType: 'text/csv', type: 'string', format: 'binary')]
    #[OpenApiResponse(200, 'XLSX export', mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', type: 'string', format: 'binary')]
    #[OpenApiResponse(200, 'PDF export', mediaType: 'application/pdf', type: 'string', format: 'binary')]
    #[OpenApiResponse(403, 'Forbidden', type: 'array{message: string}')]
    // `errors` is absent when the row cap is what refused the export: that answer carries only a message.
    #[OpenApiResponse(422, 'Validation error or export limit exceeded', type: 'array{message: string, errors?: array<string, list<string>>}')]
    public function __invoke(Request $request, string $format): StreamedResponse|Response
    {
        $actor = $request->user();

        if (! $actor instanceof User) {
            abort(401);
        }

        $filters = PropertyFilterData::forTableQuery($request->query());
        $query = Property::query()->listFor($filters)->withExportRelations();

        $count = (clone $query)->toBase()->getCountForPagination();
        // The limit also caps the stream, so a row added meanwhile cannot push past it.
        $limit = ExportLimit::ensureWithin($count, $format);
        $properties = ['format' => $format, 'rows' => $count];
        // Written before the first byte: a download cut off halfway still delivered personal data.
        $this->audit->log('property.export_started', null, $properties, $actor, 'properties');

        $transformer = new PropertyExportTransformer;
        $rows = $this->withCompletionAudit(
            $transformer->rows($query->limit($limit)),
            $properties,
            $actor,
        );
        $filename = 'properties.'.$format;

        if ($format === 'pdf') {
            return $this->exporter->pdf($filename, 'exports.properties', [
                'title' => 'Properties',
                'columns' => $transformer->headers(),
                'rows' => $rows,
            ]);
        }

        return $this->exporter->tabular($filename, $transformer->headers(), $rows);
    }

    /**
     * The completion entry, written once every row was produced. A start entry without it is a download that was cut off.
     *
     * @param iterable<int, array<string, string|int|float>> $rows
     * @param array<string, string|int> $properties
     * @return Generator<int, array<string, string|int|float>>
     */
    private function withCompletionAudit(iterable $rows, array $properties, User $actor): Generator
    {
        foreach ($rows as $row) {
            yield $row;
        }

        $this->audit->log('property.exported', null, $properties, $actor, 'properties');
    }
}
