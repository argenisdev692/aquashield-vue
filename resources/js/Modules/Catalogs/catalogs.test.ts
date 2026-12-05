// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';
import { INTERRUPTED_COPY } from '@/lib/inertia-errors';
import { a11yViolations } from '@/test/a11y';
import { propOf } from '@/test/props';

const { router, post, put } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        patch: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, options: unknown) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router,
        useForm: (data: Record<string, string>) =>
            Object.assign(actual.useForm(data), { post, put }),
        usePage: () => ({ url: '/zones', props: { flash: {} } }),
    };
});

import CatalogForm from './components/CatalogForm.vue';
import CatalogIndex from './components/CatalogIndex.vue';
import CatalogShow from './components/CatalogShow.vue';
import ColorBadge from './components/ColorBadge.vue';
import ColorField from './components/ColorField.vue';
import { readableInk } from './color';
import { CLAIM_STATUSES, INSURANCE_COMPANIES, ZONES, type CatalogRecord } from './definitions';
import { catalogForm, catalogSchema } from './schemas/catalog';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const UUID = '0192f0c0-0000-7000-8000-000000000001';

const zone: CatalogRecord = {
    uuid: UUID,
    zone_name: 'Kitchen',
    zone_type: 'interior',
    code: 'KIT',
    description: null,
    created_by: 'Aqua Shield',
    created_at: '2026-12-04T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const abilities = {
    canCreate: true,
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
};

const indexProps = {
    ...abilities,
    catalog: ZONES,
    records: { data: [zone], current_page: 1, per_page: 15, total: 1 },
    filters: { search: null, trashed: false, sort: '-created_at', perPage: 15 },
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

type Options = { onCancel?: () => void; onFinish?: () => void };

describe('CatalogIndex', () => {
    it('lists the records with readable values and no accessibility violations', async () => {
        const wrapper = await render(CatalogIndex, indexProps);

        expect(wrapper.text()).toContain('Kitchen');
        // The stored value is shown by its label, and an empty one is spoken.
        expect(wrapper.text()).toContain('Interior');
        expect(wrapper.text()).toContain('Not set');
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });

    it('offers only what the user may do', async () => {
        const wrapper = await render(CatalogIndex, {
            ...indexProps,
            canCreate: false,
            canUpdate: false,
            canDelete: false,
        });

        const actions = propOf(wrapper.findComponent(DataTableRowActions), 'actions');

        expect((actions as { label: string }[]).map((action) => action.label)).toEqual(['View']);
        expect(wrapper.find('a[href="/zones/create"]').exists()).toBe(false);
    });

    it('says a write was interrupted instead of failing silently', async () => {
        const wrapper = await render(CatalogIndex, indexProps);

        wrapper.findComponent(DataTableKit).vm.$emit('bulkDelete', [zone]);
        await flushPromises();

        expect(router.post).toHaveBeenCalledWith(
            '/zones/bulk-delete',
            { uuids: [UUID] },
            expect.anything(),
        );

        const options = router.post.mock.calls[0]![2] as Options;
        options.onCancel!();
        options.onFinish!();
        await flushPromises();

        expect(wrapper.text()).toContain(INTERRUPTED_COPY);
    });

    it('sends one write at a time', async () => {
        const wrapper = await render(CatalogIndex, indexProps);
        const kit = wrapper.findComponent(DataTableKit);

        kit.vm.$emit('bulkDelete', [zone]);
        kit.vm.$emit('bulkDelete', [zone]);
        await flushPromises();

        expect(router.post).toHaveBeenCalledOnce();
    });

    it('keeps each row menu from re-rendering when unrelated state changes', async () => {
        const wrapper = await render(CatalogIndex, indexProps);
        const menu = wrapper.findComponent(DataTableRowActions);
        const before = propOf(menu, 'actions');

        wrapper.findComponent(DataTableKit).vm.$emit('bulkRestore', [zone]);
        await flushPromises();

        // Same array instance: Vue skips the child (props stability).
        expect(propOf(menu, 'actions')).toBe(before);
    });
});

describe('CatalogShow', () => {
    it('links contact values safely and has no accessibility violations', async () => {
        const wrapper = await render(CatalogShow, {
            catalog: INSURANCE_COMPANIES,
            record: {
                ...zone,
                insurance_company_name: 'Acme Mutual',
                email: 'claims@example.com',
                website: 'javascript:alert(1)',
                phone: null,
                address: null,
            },
            canUpdate: true,
            canDelete: true,
            canRestore: false,
        });

        expect(wrapper.find('a[href="mailto:claims@example.com"]').exists()).toBe(true);
        // Not http(s): shown as text, never bound to `href`.
        expect(wrapper.html()).not.toContain('href="javascript:');
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });

    it('keeps the delete dialog open and explains an interrupted delete', async () => {
        const wrapper = await render(CatalogShow, {
            catalog: ZONES,
            record: zone,
            canUpdate: true,
            canDelete: true,
            canRestore: false,
        });

        wrapper.findComponent(CrudDialog).vm.$emit('confirm');
        await flushPromises();
        (router.delete.mock.calls[0]![1] as Options).onCancel!();
        await flushPromises();

        expect(wrapper.findComponent(CrudDialog).props('error')).toBe(INTERRUPTED_COPY);
    });
});

describe('CatalogForm', () => {
    it('labels every control and describes the name with its availability region', async () => {
        const wrapper = await render(CatalogForm, { catalog: ZONES });
        const input = wrapper.get('input[name="zone_name"]');
        const described = input.attributes('aria-describedby')!.split(' ');

        expect(
            described.some(
                (id) => document.getElementById(id)?.getAttribute('aria-live') === 'polite',
            ),
        ).toBe(true);
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });

    it('blocks an invalid submit before any request', async () => {
        const wrapper = await render(CatalogForm, { catalog: ZONES });

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter the zone name');
    });

    it('updates the record it was opened for', async () => {
        const wrapper = await render(CatalogForm, { catalog: ZONES, record: zone });

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(put).toHaveBeenCalledWith(`/zones/${UUID}`, expect.anything());
    });
});

describe('colour', () => {
    it('always picks the ink with the better contrast', () => {
        expect(readableInk('#000000')).toBe('light');
        expect(readableInk('#FFFFFF')).toBe('dark');
    });

    it('never puts a malformed value in a style attribute', async () => {
        const wrapper = await render(ColorBadge, { color: 'red;x:y', label: 'Open' });

        expect(wrapper.html()).not.toContain('style=');
        expect(wrapper.text()).toBe('Open');
    });

    it('exposes the chosen swatch as pressed, not by colour alone', async () => {
        const preset = CLAIM_STATUSES.fields[0]!.presets!;
        const wrapper = await render(ColorField, {
            label: 'Background color',
            name: 'background_color',
            presets: preset,
            preview: 'Open',
            modelValue: preset[0]!.value,
        });

        const pressed = wrapper.findAll('button[aria-pressed="true"]');

        expect(pressed).toHaveLength(1);
        expect(pressed[0]!.find('svg').exists()).toBe(true);
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });
});

describe('catalogSchema', () => {
    it('needs a source URL before a contact counts as verified', () => {
        const definition = {
            ...INSURANCE_COMPANIES,
            fields: [
                { key: 'source_url', label: 'Source URL', kind: 'url' as const },
                { key: 'verified_at', label: 'Verified on', kind: 'date' as const },
            ],
        };
        const result = catalogSchema(definition).safeParse({
            ...catalogForm(definition),
            insurance_company_name: 'Acme',
            verified_at: '2026-12-01',
        });

        expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(['verified_at']);
    });
});
