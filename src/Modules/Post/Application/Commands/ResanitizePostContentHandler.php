<?php

declare(strict_types=1);

namespace Modules\Post\Application\Commands;

use Modules\Post\Application\Ports\PostRepositoryPort;
use Modules\Post\Domain\Ports\PostHtmlSanitizerPort;
use Modules\Post\Domain\Ports\PostPublicFeedCachePort;

/**
 * Passes every stored body through the current sanitizer, for bodies saved
 * under an older rule set.
 */
final readonly class ResanitizePostContentHandler
{
    public function __construct(
        private PostRepositoryPort $posts,
        private PostHtmlSanitizerPort $sanitizer,
        private PostPublicFeedCachePort $cache,
    ) {}

    /**
     * A body that would end up empty is reported and left as it is, for a person
     * to look at.
     *
     * @return list<array{uuid: string, hasHiddenMarkup: bool, emptied: bool}>
     */
    public function handle(bool $apply): array
    {
        $changes = [];
        $written = false;

        foreach ($this->posts->storedContents() as $uuid => $stored) {
            $clean = $this->sanitizer->sanitize($stored);

            if ($clean === $stored) {
                continue;
            }

            $changes[] = [
                'uuid' => $uuid,
                // Comments, declarations and processing instructions: what the old parser let through.
                'hasHiddenMarkup' => str_contains($stored, '<!') || str_contains($stored, '<?'),
                'emptied' => $clean === '',
            ];

            if ($apply && $clean !== '') {
                $this->posts->replaceContent($uuid, $clean);
                $written = true;
            }
        }

        if ($written) {
            $this->cache->flush();
        }

        return $changes;
    }
}
