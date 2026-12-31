// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

type VisitOptions = { forceFormData?: boolean; onFinish?: () => void };

const { routerPost, routerPut, routerDelete } = vi.hoisted(() => ({
    routerPost: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
    routerPut: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
    routerDelete: vi.fn<(url: string, options: VisitOptions) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof Inertia>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: {
        on: () => () => undefined,
        visit: vi.fn<(url: string) => void>(),
        post: routerPost,
        put: routerPut,
        delete: routerDelete,
    },
    usePoll: () => ({ start: vi.fn<() => void>(), stop: vi.fn<() => void>() }),
    usePage: () => ({ url: '/claims', props: { flash: {}, errors: {} } }),
}));

import ScopeSheetPage from '@/Pages/Claims/ScopeSheet.vue';

const PAGE: Modules.ScopeSheets.Data.ScopeSheetPageData = {
    claim_uuid: '01990000-0000-7000-8000-000000000001',
    claim_reference: 'AQ-000123',
    claimant_name: 'Maria Lopez',
    address: '12 Bay Street, Houston, TX 77001',
    max_front_house_photos: 3,
    max_house_number_photos: 1,
    max_zones: 20,
    max_zone_photos: 12,
    max_total_zone_photos: 120,
    max_upload_batch: 10,
};

const SHEET: Modules.ScopeSheets.Data.ScopeSheetData = {
    uuid: '01990000-0000-7000-8000-000000000002',
    description: null,
    created_by: 'Ana Perez',
    updated_at: '2026-12-18T10:00:00+00:00',
    front_house_photos: [{ uuid: 'p1', url: '/front.webp' }],
    house_number_photos: [],
    zones: [
        {
            uuid: 'z1',
            zone_name: 'Kitchen',
            position: 1,
            notes: 'Stained ceiling',
            photos: [{ uuid: 'z1p1', url: '/kitchen.webp' }],
        },
    ],
    registered_at: null,
    pdf_current: false,
};

const BASE = `/claims/${PAGE.claim_uuid}/scope-sheet`;

const settle = async (): Promise<void> => {
    await flushPromises();
    await flushPromises();
};

const show = async (props: Record<string, unknown> = {}) => {
    const wrapper = mount(ScopeSheetPage, {
        attachTo: document.body,
        props: {
            page: PAGE,
            sheet: SHEET,
            zoneOptions: [{ value: 'zone-a', label: 'Bathroom' }],
            canCreate: true,
            canUpdate: true,
            canDelete: true,
            ...props,
        },
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await settle();

    return wrapper;
};

const all = <T extends Element = HTMLElement>(selector: string): T[] =>
    Array.from(document.body.querySelectorAll(selector)) as unknown as T[];

const nameOf = (element: Element): string =>
    element.getAttribute('aria-label') ?? (element.textContent ?? '').replace(/\s+/g, ' ').trim();

const buttons = (name: string | RegExp): HTMLButtonElement[] =>
    all<HTMLButtonElement>('button').filter((element) =>
        typeof name === 'string' ? nameOf(element) === name : name.test(nameOf(element)),
    );

const button = (name: string | RegExp): HTMLButtonElement => {
    const [first] = buttons(name);

    if (first === undefined) {
        throw new Error(
            `No button named ${String(name)}. Found: ${all('button').map(nameOf).join(' | ')}`,
        );
    }

    return first;
};

const click = async (element: HTMLElement): Promise<void> => {
    element.click();
    await settle();
};

const fileInput = (label: RegExp): HTMLInputElement | undefined =>
    all<HTMLInputElement>('input[type="file"]').find((input) => {
        const labelled =
            input.getAttribute('aria-label') ??
            all<HTMLLabelElement>('label')
                .filter((item) => item.htmlFor === input.id || item.contains(input))
                .map((item) => item.textContent ?? '')
                .join(' ');

        return label.test(labelled.replace(/\s+/g, ' '));
    });

beforeAll(() => {
    Element.prototype.scrollIntoView = () => undefined;
    URL.createObjectURL ??= () => 'blob:preview';
    URL.revokeObjectURL ??= () => undefined;
});

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

describe('scope sheet screen', () => {
    it('starts a sheet for a claim that has none', async () => {
        await show({ sheet: null });

        await click(button(/start scope sheet/i));

        expect(routerPost).toHaveBeenCalledWith(BASE, { description: '' }, expect.anything());
    });

    it('offers no start to someone who may not create one', async () => {
        const wrapper = await show({ sheet: null, canCreate: false });

        expect(buttons(/start scope sheet/i)).toHaveLength(0);
        expect(wrapper.text()).toContain('No scope sheet yet');
    });

    it('uploads chosen photos to their album', async () => {
        await show();
        const file = new File(['x'], 'front.jpg', { type: 'image/jpeg' });
        const input = fileInput(/add front of the house photos/i);

        expect(input).toBeDefined();
        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        input?.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();

        await vi.waitFor(() =>
            expect(routerPost).toHaveBeenCalledWith(
                `${BASE}/presentation-photos/front_house`,
                { photos: [file] },
                expect.objectContaining({ forceFormData: true }),
            ),
        );
    });

    it('registers from the review step and offers the PDF only once there is one', async () => {
        const first = await show();

        await click(button(/review & register/i));
        expect(buttons(/download pdf/i)).toHaveLength(0);
        await click(button('Register scope sheet'));

        expect(routerPost).toHaveBeenCalledWith(`${BASE}/document`, {}, expect.anything());

        first.unmount();
        const registered = await show({
            sheet: { ...SHEET, registered_at: '2026-12-18T11:00:00+00:00' },
        });

        expect(registered.text()).toContain('Changes not in the PDF');
        expect(buttons(/download pdf/i).length).toBeGreaterThan(0);
    });

    it('will not register a sheet without an affected area', async () => {
        await show({ sheet: { ...SHEET, zones: [] } });

        await click(button('Continue'));
        await click(button('Continue'));

        expect(button('Register scope sheet').disabled).toBe(true);
    });

    it('saves a new order of the areas from the move buttons', async () => {
        const [kitchen] = SHEET.zones;
        const bathroom = {
            ...kitchen!,
            uuid: 'z2',
            zone_name: 'Bathroom',
            position: 2,
            photos: [],
        };
        await show({ sheet: { ...SHEET, zones: [kitchen!, bathroom] } });
        await click(button('Continue'));

        expect(button('Reorder Kitchen, area 1')).toBeTruthy();
        await click(button('Move Bathroom, area 2 up'));

        expect(routerPut).toHaveBeenCalledWith(
            `${BASE}/zones/order`,
            { uuids: ['z2', 'z1'] },
            expect.anything(),
        );
    });

    it('opens a photo large', async () => {
        await show();

        await click(button('View Front of the house photo 1'));

        expect(document.body.querySelector('[data-lightbox-stage] img')?.getAttribute('src')).toBe(
            '/front.webp',
        );
        expect(routerDelete).not.toHaveBeenCalled();
    });

    it('asks before removing a photo', async () => {
        await show();

        await click(button('Remove Front of the house photo 1'));
        expect(routerDelete).not.toHaveBeenCalled();
        await click(button('Remove'));

        expect(routerDelete).toHaveBeenCalledWith(
            `${BASE}/presentation-photos/front_house/p1`,
            expect.anything(),
        );
    });

    it('shows the photos without any control to someone who may not change them', async () => {
        await show({ canUpdate: false, canDelete: false });

        expect(all('img[alt="Front of the house 1"]').length).toBeGreaterThan(0);
        expect(fileInput(/add front of the house photos/i)).toBeUndefined();
        expect(buttons(/remove/i)).toHaveLength(0);
    });

    it('has no accessibility violations', async () => {
        const wrapper = await show();

        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);
    });
});
