/**
 * Inertia without a server, for page tests: visits are recorded, not made, and
 * `useForm` keeps its real state. Use it from a mock factory:
 *
 *   vi.mock('@inertiajs/vue3', async (importOriginal) =>
 *       (await import('@/test/inertiaDouble')).inertiaDouble(await importOriginal()));
 */
import type * as Inertia from '@inertiajs/vue3';
import { vi } from 'vitest';
import { LinkStub } from './inertia';

export interface VisitOptions {
    onSuccess?: () => void;
    onError?: (errors: Record<string, string>) => void;
    onFinish?: () => void;
    onHttpException?: (response: { status: number }) => void;
}

/** Every write: the address, the data as it is sent, and the visit options. */
export const submitted = vi.fn<(url: string, data: unknown, options?: VisitOptions) => void>();
export const visited = vi.fn<(url: string) => void>();

export const inertiaDouble = (actual: typeof Inertia) => ({
    ...actual,
    Head: { render: () => null },
    Link: LinkStub,
    router: {
        on: () => () => undefined,
        visit: visited,
        post: submitted,
        put: submitted,
        patch: submitted,
        delete: (url: string, options?: VisitOptions) => submitted(url, undefined, options),
    },
    useForm: (data: Record<string, string>) => {
        const form = actual.useForm(data);
        let shape = (values: unknown): unknown => values;
        const send = (url: string, options?: VisitOptions): void =>
            submitted(url, shape(form.data()), options);

        return Object.assign(form, {
            post: send,
            put: send,
            transform: (callback: (values: unknown) => unknown) => {
                shape = callback;

                return form;
            },
        });
    },
    usePage: () => ({ url: '/', props: { flash: {}, errors: {} } }),
});
