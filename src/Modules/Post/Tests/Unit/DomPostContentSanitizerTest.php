<?php

declare(strict_types=1);

namespace Modules\Post\Tests\Unit;

use Modules\Post\Infrastructure\Ai\DomPostContentSanitizer;
use PHPUnit\Framework\TestCase;

class DomPostContentSanitizerTest extends TestCase
{
    public function test_removes_scripts_unknown_tags_and_unsafe_links(): void
    {
        $html = '<div onclick="evil()"><script>alert(1)</script><p>Safe <strong>text</strong></p>'
            .'<a href="javascript:alert(1)" style="color:red">bad</a>'
            .'<a href="https://example.com">good</a></div>';

        $output = (new DomPostContentSanitizer)->sanitize($html);

        $this->assertStringNotContainsString('<script', $output);
        $this->assertStringNotContainsString('javascript:', $output);
        $this->assertStringNotContainsString('onclick', $output);
        $this->assertStringNotContainsString('style=', $output);
        $this->assertStringContainsString('<p>Safe <strong>text</strong></p>', $output);
        $this->assertStringContainsString('href="https://example.com"', $output);
    }

    public function test_unwraps_unknown_containers_without_losing_safe_children(): void
    {
        $output = (new DomPostContentSanitizer)->sanitize('<section><h2>Heading</h2><p>Body</p></section>');

        $this->assertStringContainsString('<h2>Heading</h2>', $output);
        $this->assertStringContainsString('<p>Body</p>', $output);
        $this->assertStringNotContainsString('<section', $output);
    }

    public function test_sanitizes_the_sibling_after_a_dropped_or_unwrapped_node(): void
    {
        $sanitizer = new DomPostContentSanitizer;

        $dropped = $sanitizer->sanitize('<script>alert(1)</script><p onclick="evil()">Safe?</p>');
        $this->assertStringNotContainsString('onclick', $dropped);
        $this->assertStringContainsString('<p>Safe?</p>', $dropped);

        $iframe = $sanitizer->sanitize('<iframe src="x"></iframe><p onmouseover="evil()">Text</p>');
        $this->assertStringNotContainsString('onmouseover', $iframe);
        $this->assertStringContainsString('<p>Text</p>', $iframe);

        $unwrapped = $sanitizer->sanitize('<section><p>First</p></section><p style="color:red">Second</p>');
        $this->assertStringNotContainsString('style=', $unwrapped);
        $this->assertStringContainsString('<p>Second</p>', $unwrapped);
    }

    public function test_drops_raw_text_containers_before_their_payload_can_become_active_html(): void
    {
        $payloads = [
            '<xmp><img src=x onerror=alert(1)></xmp>',
            '<noembed><script>alert(1)</script></noembed>',
            '<noframes><a href="javascript:alert(1)">unsafe</a></noframes>',
            '<noscript><img src=x onerror=alert(1)></noscript>',
            '<textarea><img src=x onerror=alert(1)></textarea>',
            '<title><img src=x onerror=alert(1)></title>',
        ];
        $sanitizer = new DomPostContentSanitizer;

        foreach ($payloads as $payload) {
            $output = $sanitizer->sanitize($payload.'<p>Safe sibling</p>');

            $this->assertStringNotContainsString('<img', $output);
            $this->assertStringNotContainsString('<script', $output);
            $this->assertStringNotContainsString('onerror', $output);
            $this->assertStringNotContainsString('javascript:', strtolower($output));
            $this->assertStringContainsString('<p>Safe sibling</p>', $output);
        }

        $this->assertSame('', $sanitizer->sanitize('<plaintext><img src=x onerror=alert(1)>'));
        $this->assertSame('', $sanitizer->sanitize('<p>&nbsp;</p><p>&#x2003;</p><p>&#x200B;</p>'));
        $this->assertSame('', $sanitizer->sanitize('<p>&#x200E;</p><p>&#x180E;</p>'));
        $this->assertSame('', $sanitizer->sanitize('<p>&#x034F;</p><p>&#x3164;</p><p>&#xFFA0;</p><p>&#xFE0F;</p>'));
    }

    public function test_emits_only_text_and_allowlisted_elements(): void
    {
        // A browser closes `<!-->` at once; a pre-2.14 libxml2 reads on to the next `-->`,
        // so a kept comment would carry live markup to the page.
        $payloads = [
            '<!--> <img src=x onerror=alert(1)> -->',
            '<!---> <img src=x onerror=alert(1)> -->',
            '<!-- note --!> <img src=x onerror=alert(1)>',
            '<!-- plain comment -->',
            '<?pi <img src=x onerror=alert(1)> ?>',
            '<![CDATA[><img src=x onerror=alert(1)>]]>',
        ];
        $sanitizer = new DomPostContentSanitizer;

        foreach ($payloads as $payload) {
            $output = $sanitizer->sanitize('<p>Safe</p>'.$payload);

            $this->assertStringStartsWith('<p>Safe</p>', $output, $payload);
            $this->assertStringNotContainsString('<!', $output, $payload);
            $this->assertStringNotContainsString('<?', $output, $payload);
            $this->assertStringNotContainsString('<img', $output, $payload);
        }
    }

    public function test_input_cannot_close_its_way_out_of_the_fragment(): void
    {
        $output = (new DomPostContentSanitizer)->sanitize('<p>a</p></div></body><p onclick="evil()">b</p>');

        $this->assertSame('<p>a</p><p>b</p>', $output);
    }

    public function test_keeps_unicode_and_entities_as_written(): void
    {
        $output = (new DomPostContentSanitizer)->sanitize('<p>Café &amp; reparación &lt;hoy&gt;</p>');

        $this->assertSame('<p>Café &amp; reparación &lt;hoy&gt;</p>', $output);
    }

    public function test_rejects_protocol_relative_and_backslash_links(): void
    {
        $output = (new DomPostContentSanitizer)->sanitize(
            '<a href="/\evil.example">slash-backslash</a>'
            .'<a href="\\evil.example">backslash</a>'
            .'<a href="java&#x73;cript:alert(1)">encoded</a>',
        );

        $this->assertStringNotContainsString('evil.example', $output);
        $this->assertStringNotContainsString('javascript', strtolower($output));
    }
}
