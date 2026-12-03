import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { templateCompilerOptions } from '@tresjs/core';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests for the pure frontend logic, plus component behaviour that no
 * architecture grep can see. The default environment stays `node`; a component
 * test opts into jsdom with the `// @vitest-environment jsdom` docblock.
 *
 * Separate from `vite.config.js` on purpose: that one boots the laravel-vite
 * plugin, which a test run does not need. The alias list mirrors it.
 */
export default defineConfig({
    // Same template option as vite.config.js: `/img/...` stays a public URL.
    plugins: [
        vue({
            template: {
                ...templateCompilerOptions.template,
                transformAssetUrls: { base: null, includeAbsolute: false },
            },
        }),
    ],
    resolve: {
        alias: [
            {
                find: '@/pages',
                replacement: fileURLToPath(new URL('./resources/js/Pages/', import.meta.url)),
            },
            {
                find: '@/layouts',
                replacement: fileURLToPath(new URL('./resources/js/Layouts/', import.meta.url)),
            },
            { find: '@', replacement: fileURLToPath(new URL('./resources/js/', import.meta.url)) },
        ],
    },
    test: {
        environment: 'node',
        // Legacy React suites stay included: they fail until their code is ported,
        // so no coverage disappears silently.
        include: ['resources/js/**/*.test.{ts,tsx}'],
    },
});
