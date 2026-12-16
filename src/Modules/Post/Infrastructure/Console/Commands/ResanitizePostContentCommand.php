<?php

declare(strict_types=1);

namespace Modules\Post\Infrastructure\Console\Commands;

use Illuminate\Console\Command;
use Modules\Post\Application\Commands\ResanitizePostContentHandler;

final class ResanitizePostContentCommand extends Command
{
    protected $signature = 'posts:resanitize {--apply : Write the cleaned bodies. Without it nothing changes.}';

    protected $description = 'Run stored post bodies through the current HTML sanitizer.';

    public function handle(ResanitizePostContentHandler $handler): int
    {
        $apply = (bool) $this->option('apply');
        $changes = $handler->handle($apply);

        if ($changes === []) {
            $this->info('Every stored post body is already clean.');

            return self::SUCCESS;
        }

        $this->table(['Post', 'Hidden markup', 'Would be empty'], array_map(
            static fn (array $change): array => [
                $change['uuid'],
                $change['hasHiddenMarkup'] ? 'yes' : 'no',
                $change['emptied'] ? 'yes (left as is)' : 'no',
            ],
            $changes,
        ));

        $this->info($apply
            ? 'Cleaned the posts listed above, except those marked as left as is.'
            : count($changes).' post(s) would change. Run again with --apply to write them.');

        return self::SUCCESS;
    }
}
