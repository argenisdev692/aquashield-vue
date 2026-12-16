<?php

declare(strict_types=1);

namespace Modules\Post\Infrastructure\Ai;

use Dom\Element;
use Dom\HTMLDocument;
use Dom\Node;
use Dom\Text;
use Modules\Post\Domain\Ports\PostHtmlSanitizerPort;

/**
 * Parses with the HTML5 algorithm, as the browser that renders the body does.
 * `DOMDocument` follows the system libxml2, which before 2.14 read comments and
 * other constructs differently, so markup could pass through unseen.
 *
 * Only text and the allowlisted elements come out: comments and every other
 * kind of node are removed.
 */
final readonly class DomPostContentSanitizer implements PostHtmlSanitizerPort
{
    /** @var list<string> */
    private const array ALLOWED_TAGS = ['p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'blockquote', 'a', 'br'];

    /** @var list<string> */
    private const array DROP_CONTENT_TAGS = [
        'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template',
        'xmp', 'plaintext', 'noembed', 'noframes', 'noscript', 'textarea', 'title',
    ];

    public function sanitize(string $html): string
    {
        $document = HTMLDocument::createFromString('<!DOCTYPE html><body></body>', LIBXML_NOERROR, 'UTF-8');

        // Fragment parsing, like `innerHTML` in the page: no tag in the input can
        // close the wrapper and escape it.
        $wrapper = $document->createElement('div');
        $wrapper->innerHTML = $html;

        $this->sanitizeChildren($wrapper);

        $output = '';

        foreach ($wrapper->childNodes as $node) {
            $output .= $document->saveHtml($node);
        }

        return $this->hasReadableText($output) ? $output : '';
    }

    private function sanitizeChildren(Node $parent): void
    {
        // Snapshot the child list: nodes are removed or unwrapped while walking it.
        foreach (iterator_to_array($parent->childNodes) as $node) {
            if ($node instanceof Text) {
                continue;
            }

            if (! $node instanceof Element || in_array(strtolower($node->localName), self::DROP_CONTENT_TAGS, true)) {
                $parent->removeChild($node);

                continue;
            }

            $this->sanitizeChildren($node);
            $tag = strtolower($node->localName);

            if (! in_array($tag, self::ALLOWED_TAGS, true)) {
                $this->unwrap($parent, $node);

                continue;
            }

            foreach (iterator_to_array($node->attributes) as $attribute) {
                if ($tag !== 'a' || $attribute->name !== 'href' || ! $this->safeHref($attribute->value)) {
                    $node->removeAttributeNode($attribute);
                }
            }
        }
    }

    private function unwrap(Node $parent, Element $element): void
    {
        while ($element->firstChild !== null) {
            $parent->insertBefore($element->firstChild, $element);
        }

        $parent->removeChild($element);
    }

    private function hasReadableText(string $html): bool
    {
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5);
        $normalized = preg_replace(
            '/^[\s\p{Z}\p{Default_Ignorable_Code_Point}]+|[\s\p{Z}\p{Default_Ignorable_Code_Point}]+$/u',
            '',
            $text,
        );

        return $normalized !== null && $normalized !== '';
    }

    private function safeHref(string $href): bool
    {
        $value = trim(html_entity_decode($href, ENT_QUOTES | ENT_HTML5, 'UTF-8'));

        if (
            $value === ''
            || str_starts_with($value, '//')
            || str_contains($value, '\\')
            || preg_match('/[\x00-\x20]/', $value) === 1
        ) {
            return false;
        }

        $scheme = parse_url($value, PHP_URL_SCHEME);

        if ($scheme === false) {
            return false;
        }

        if ($scheme === null) {
            return true;
        }

        return in_array(strtolower($scheme), ['http', 'https', 'mailto'], true);
    }
}
