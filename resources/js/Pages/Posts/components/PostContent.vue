<script setup lang="ts">
/**
 * Read-only renderer for a stored post body, and the only `v-html` in the app.
 *
 * It is safe by contract: every manual and AI-generated body is rewritten by
 * `Modules\Post\Infrastructure\Ai\DomPostContentSanitizer` before it is stored
 * (`CreatePostHandler` / `UpdatePostHandler`), keeping only `p, h2, h3, ul, ol,
 * li, strong, em, blockquote, a[href], br` and dropping unsafe `href` schemes.
 * `FrontendBoundariesTest` pins this file as the single sink. Never pass a value
 * that came straight from a request: an unsanitized `html` prop is an XSS.
 */
defineProps<{ html: string }>();
</script>

<template>
    <!-- Server-sanitized allowlist, see the docblock above. -->
    <div class="post-content" v-html="html" />
</template>
