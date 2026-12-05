import { createInertiaApp, router } from '@inertiajs/vue3';
import { PiniaColada, useQueryCache } from '@pinia/colada';
import { PiniaColadaAutoRefetch } from '@pinia/colada-plugin-auto-refetch';
import { PiniaColadaRetry } from '@pinia/colada-plugin-retry';
import { createPinia } from 'pinia';
import { ConfigProvider, TooltipProvider } from 'reka-ui';
import { createApp, h, type DefineComponent } from 'vue';
import ConnectionBanner from '@/Components/ConnectionBanner.vue';
import ErrorBoundary from '@/Components/ErrorBoundary.vue';
import { installSignedOutCleanup } from '@/lib/session-teardown';
import { getCspNonce } from '@/lib/csp';
import { formatPageTitle } from '@/lib/page-title';
import { QUERY_RETRY } from '@/lib/query-retry';
import {
    installClientErrorReporting,
    reportClientError,
} from '@/Modules/Diagnostics/composables/clientErrors';
import { reportQueryFailures } from '@/Modules/Diagnostics/composables/reportQueryFailures';

const cspNonce = getCspNonce();

installClientErrorReporting();

/*
 * One place that turns an Inertia response failure into a diagnostic line.
 * The default modal still owns the user-facing copy; this only records what the
 * browser knew (status, route, field names — never values or payloads).
 * Connection failures belong to `ConnectionBanner`.
 */
router.on('httpException', (event) => {
    console.error('[inertia] http exception', { status: event.detail.response.status });
});

router.on('error', (event) => {
    console.error('[inertia] request errors', Object.keys(event.detail.errors));
});

createInertiaApp({
    title: formatPageTitle,
    // Inertia's progress bar and error modal inject styles; the CSP needs the nonce.
    nonce: cspNonce,
    resolve: (name) => {
        const pages = import.meta.glob<{ default: DefineComponent }>('./Pages/**/*.vue');
        const page = pages[`./Pages/${name}.vue`];

        if (!page) {
            throw new Error(`Inertia page not found: ${name}`);
        }

        return page().then((module) => module.default);
    },
    setup({ el, App, props, plugin }) {
        // `el` is null only under SSR, which is disabled in this project.
        if (!el) {
            return;
        }

        // ConfigProvider hands the nonce to the Reka UI primitives that inject styles.
        const app = createApp({
            render: () =>
                h(ConfigProvider, { nonce: cspNonce }, () =>
                    h(TooltipProvider, { delayDuration: 0 }, () => [
                        h(ErrorBoundary, null, () => h(App, props)),
                        h(ConnectionBanner),
                    ]),
                ),
        });

        // The error's message can quote user data, so only its class is recorded.
        app.config.errorHandler = (error, _instance, info) => {
            console.error('[vue] unhandled error', {
                name: error instanceof Error ? error.name : typeof error,
                info,
            });
            reportClientError('vue', error, info);
        };

        const pinia = createPinia();

        app.use(plugin)
            .use(pinia)
            .use(PiniaColada, {
                // Defaults for an unconfigured query; module composables still
                // declare their own `staleTime` and `gcTime`.
                queryOptions: { staleTime: 30_000, gcTime: 300_000 },
                // The reporter goes after the retry plugin: it reports final failures only.
                plugins: [
                    PiniaColadaAutoRefetch(),
                    PiniaColadaRetry(QUERY_RETRY),
                    reportQueryFailures,
                ],
            });

        installSignedOutCleanup(useQueryCache(pinia), props.initialPage);
        app.mount(el);
    },
    progress: {
        color: 'var(--color-aq-accent)',
    },
});
