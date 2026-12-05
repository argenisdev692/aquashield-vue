import { defineConfig } from 'vite';
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { templateCompilerOptions } from '@tresjs/core';

// Order matters: Vite's alias uses the first string-prefix match and never
// falls through to a later entry when the file is missing. `@/pages` is listed
// first so pages resolve before the app folder catches the prefix.
// `find` must NOT end in "/" - the resolver appends it when matching.
const alias = [
    {
        find: '@/pages',
        replacement: fileURLToPath(new URL('./resources/js/Pages/', import.meta.url)),
    },
    {
        find: '@/layouts',
        replacement: fileURLToPath(new URL('./resources/js/Layouts/', import.meta.url)),
    },
    { find: '@', replacement: fileURLToPath(new URL('./resources/js/', import.meta.url)) },
];

/*
 * Source maps are kept to read production error reports (they name a chunk,
 * line and column) and are moved out of the web root so they are never served:
 * that would expose the original source (OWASP A02/A05).
 */
const privateSourceMaps = () => ({
    name: 'private-source-maps',
    apply: 'build',
    writeBundle(options, bundle) {
        const target = fileURLToPath(new URL('./sourcemaps/', import.meta.url));

        rmSync(target, { recursive: true, force: true });
        mkdirSync(target, { recursive: true });

        for (const file of Object.keys(bundle)) {
            if (file.endsWith('.map')) {
                renameSync(join(options.dir, file), join(target, basename(file)));
            }
        }
    },
});

/*
 * Chunk groups chosen by measuring the gzip closure of every page: they cut
 * requests per page by about a quarter without adding bytes. Grouping the UI
 * libraries was measured and rejected, because the entry then ships all of them.
 */
const fromPackages = (names) => new RegExp(`node_modules[\\/](${names})[\\/]`);
const chunkGroups = [
    {
        name: 'framework',
        test: fromPackages(
            'vue|@vue|@inertiajs|pinia|@pinia|es-toolkit|laravel-precognition|hookable',
        ),
        priority: 30,
    },
    { name: 'icons', test: fromPackages('@lucide'), minShareCount: 4, priority: 25 },
];

export default defineConfig(({ command }) => ({
    // Laravel serves `public/` itself. Vite only needs to serve it in dev so
    // CSS `url('/img/...')` masks and the shield texture resolve on the Vite
    // origin; laravel-vite-plugin disables publicDir by default, which made
    // those images 404 in dev while the production build worked. On build it
    // stays off so `public/` is never copied into the build directory.
    publicDir: command === 'serve' ? 'public' : false,
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.ts'],
            refresh: true,
        }),
        vue({
            // Asset URLs in templates point at `public/` through Laravel, not
            // through Vite imports.
            template: {
                // `<Tres*>` and `<primitive>` are renderer elements, not components.
                ...templateCompilerOptions.template,
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
        tailwindcss(),
        privateSourceMaps(),
    ],
    resolve: {
        alias,
    },
    build: {
        // No `sourceMappingURL` comment; `privateSourceMaps` moves the files.
        sourcemap: 'hidden',
        rolldownOptions: { output: { codeSplitting: { groups: chunkGroups } } },
    },
    server: {
        // Bind IPv4 explicitly. Vite otherwise writes `http://[::1]:5173`
        // into public/hot on Windows, and a CSP host-source cannot express an
        // IPv6 literal — the dev page loses its stylesheet and fonts while
        // the built assets keep working.
        host: '127.0.0.1',
        // The CSP allowlist in SecurityHeaders is origin-scoped. Silently
        // moving to 5174/5175 leaves the font manifest and the policy on
        // different ports, so fail loudly instead of shipping a font-less page.
        port: 5173,
        strictPort: true,
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
}));
