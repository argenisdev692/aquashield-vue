// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

type Values = Record<string, unknown>;

const { post, put, remove, routerPost, routerPatch, requestJson, submitted, permissions } =
    vi.hoisted(() => ({
        post: vi.fn<(url: string, options: unknown) => void>(),
        put: vi.fn<(url: string, options: unknown) => void>(),
        remove: vi.fn<(url: string, options?: unknown) => void>(),
        routerPost: vi.fn<(url: string, data: unknown, options?: unknown) => void>(),
        routerPatch: vi.fn<(url: string, data: unknown, options?: unknown) => void>(),
        requestJson: vi.fn<(path: string) => Promise<unknown>>(),
        /* What each submit would send, after `transform`. */
        submitted: [] as unknown[],
        permissions: [] as string[],
    }));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: {
            on: () => () => undefined,
            visit: vi.fn<(url: string) => void>(),
            post: routerPost,
            patch: routerPatch,
            delete: remove,
        },
        useForm: (data: Values) => {
            const form = actual.useForm(data as Record<string, string>);
            let shape: (values: Values) => unknown = (values) => values;
            const record =
                (send: (url: string, options: unknown) => void) =>
                (url: string, options: unknown) => {
                    submitted.push(shape(form.data()));
                    send(url, options);
                };

            return Object.assign(form, {
                post: record(post),
                put: record(put),
                transform: (callback: (values: Values) => unknown) => {
                    shape = callback;

                    return form;
                },
            });
        },
        usePage: () => ({
            url: '/customers',
            props: { flash: {}, authPermissions: permissions },
        }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import CustomerCreate from '@/Pages/Customers/Create.vue';
import CustomerIndex from '@/Pages/Customers/Index.vue';
import CustomerShow from '@/Pages/Customers/Show.vue';
import PropertyCreate from '@/Pages/Properties/Create.vue';
import PropertyEdit from '@/Pages/Properties/Edit.vue';
import PropertyIndex from '@/Pages/Properties/Index.vue';
import PropertyShow from '@/Pages/Properties/Show.vue';
import { directionsHref, initials, mailtoHref, telHref } from './contact';
import { customerFormValues, customerSchema } from './schemas/customer';
import { propertyFormValues, propertySchema } from './schemas/property';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    submitted.length = 0;
    permissions.length = 0;
    document.body.innerHTML = '';
    requestJson.mockResolvedValue({ options: [] });
});

const CUSTOMER = '0192f0c0-0000-7000-8000-000000000001';
const PROPERTY = '0192f0c0-0000-7000-8000-000000000002';

const linkedProperty = (uuid: string, address: string) => ({
    uuid,
    address,
    address2: null,
    city: 'Houston',
    state: 'TX',
    zip_code: '77002',
    full_address: `${address}, Houston, TX 77002`,
    role: 'owner' as const,
});

const customer: Modules.Customers.Data.CustomerData = {
    uuid: CUSTOMER,
    first_name: 'Maria',
    last_name: 'Gomez',
    full_name: 'Maria Gomez',
    email: 'maria@example.com',
    cell_phone: '+13055550101',
    home_phone: null,
    occupation: 'Teacher',
    properties: [
        linkedProperty(PROPERTY, '12 Oak Street'),
        linkedProperty('0192f0c0-0000-7000-8000-000000000003', '88 Pine Avenue'),
    ],
    created_by: 'Ada Admin',
    created_at: '2026-12-01T12:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const property: Modules.Customers.Data.PropertyData = {
    uuid: PROPERTY,
    address: '12 Oak Street',
    address2: 'Unit 4',
    city: 'Houston',
    state: 'TX',
    zip_code: '77002',
    country: 'US',
    latitude: null,
    longitude: null,
    full_address: '12 Oak Street, Unit 4, Houston, TX 77002',
    customers: [
        {
            uuid: CUSTOMER,
            first_name: 'Maria',
            last_name: 'Gomez',
            full_name: 'Maria Gomez',
            role: 'owner',
        },
    ],
    created_by: null,
    created_at: null,
    updated_at: null,
    deleted_at: null,
};

const roles = [
    { value: 'owner', label: 'Owner' },
    { value: 'co_owner', label: 'Co-owner' },
    { value: 'additional_signer', label: 'Additional signer' },
];

const listAbilities = {
    canCreate: true,
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
    canExport: true,
};

const listFilters = {
    search: null,
    trashed: false,
    sort: '-created_at',
    page: 1,
    perPage: 15,
    date_from: null,
    date_to: null,
};

const render = async (page: Component, props: Record<string, unknown>) => {
    const wrapper = mount(page, {
        props,
        attachTo: document.body,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

/* Dialogs are teleported to the body, outside the mounted wrapper. */
const body = () => new DOMWrapper(document.body);
const button = (label: string) =>
    body()
        .findAll('button')
        .find((candidate) => candidate.text() === label);

const hrefs = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.findAll('a').map((link) => link.attributes('href'));

const customerShow = (overrides: Record<string, unknown> = {}) =>
    render(CustomerShow, {
        customer: { data: customer },
        roles,
        canUpdate: true,
        canDelete: true,
        canRestore: false,
        canLinkProperties: true,
        canCreateProperty: true,
        ...overrides,
    });

const propertyShow = (overrides: Record<string, unknown> = {}) =>
    render(PropertyShow, {
        property: { data: property },
        roles,
        canUpdate: true,
        canDelete: true,
        canRestore: false,
        canLinkCustomers: true,
        ...overrides,
    });

describe('lists', () => {
    const customerList = (overrides: Record<string, unknown> = {}) =>
        render(CustomerIndex, {
            customers: { data: [customer], current_page: 1, per_page: 15, total: 1 },
            filters: { ...listFilters, property: null },
            ...listAbilities,
            ...overrides,
        });

    it('shows the first property of a customer and how many more there are', async () => {
        const wrapper = await customerList();

        expect(wrapper.text()).toContain('12 Oak Street, Houston, TX 77002');
        expect(wrapper.text()).toContain('+1');
        expect(wrapper.text()).not.toContain('88 Pine Avenue');
        expect(hrefs(wrapper)).toContain(`/customers/${CUSTOMER}`);
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('offers no create or open link without the permission', async () => {
        const wrapper = await customerList({ canCreate: false, canView: false });

        expect(hrefs(wrapper)).not.toContain('/customers/create');
        expect(hrefs(wrapper)).not.toContain(`/customers/${CUSTOMER}`);
    });

    it('names a property by its owner', async () => {
        const wrapper = await render(PropertyIndex, {
            properties: { data: [property], current_page: 1, per_page: 15, total: 1 },
            filters: {
                ...listFilters,
                state: null,
                city: null,
                zip_code: null,
                customer: null,
            },
            ...listAbilities,
        });

        expect(wrapper.text()).toContain('12 Oak Street, Unit 4');
        expect(wrapper.text()).toContain('Maria Gomez');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });
});

describe('customer file', () => {
    it('links to a property only for someone who may open it', async () => {
        const without = await customerShow();

        expect(hrefs(without)).not.toContain(`/properties/${PROPERTY}`);
        without.unmount();

        permissions.push('VIEW_PROPERTIES');
        const wrapper = await customerShow();

        expect(hrefs(wrapper)).toContain(`/properties/${PROPERTY}`);
        expect(hrefs(wrapper)).toContain(`/properties/create?customer=${CUSTOMER}`);
        expect(hrefs(wrapper)).toContain('tel:+13055550101');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('hides what the user may not do and offers a restore on a deleted record', async () => {
        const wrapper = await customerShow({
            canUpdate: false,
            canDelete: false,
            canRestore: true,
            canLinkProperties: false,
            canCreateProperty: false,
        });

        expect(button('Delete')).toBeUndefined();
        expect(button('Link existing')).toBeUndefined();
        expect(hrefs(wrapper)).not.toContain(`/customers/${CUSTOMER}/edit`);

        await button('Restore')?.trigger('click');

        expect(routerPatch).toHaveBeenCalledWith(
            `/customers/${CUSTOMER}/restore`,
            {},
            expect.anything(),
        );
    });

    it('searches the server and links the chosen property with its role', async () => {
        requestJson.mockResolvedValue({
            options: [{ uuid: 'free-1', label: '5 Elm Road, Dallas, TX 75001', detail: null }],
        });
        await customerShow();

        await button('Link existing')?.trigger('click');
        await flushPromises();

        expect(requestJson).toHaveBeenCalledWith(
            `/customers/${CUSTOMER}/property-options`,
            expect.anything(),
        );

        await body().find('input[type="radio"]').setValue(true);
        await body().find('form').trigger('submit');

        expect(put).toHaveBeenCalledWith(
            `/customers/${CUSTOMER}/properties/free-1`,
            expect.anything(),
        );
        expect(submitted).toEqual([{ role: 'owner' }]);
    });

    it('asks to choose before it links', async () => {
        await customerShow();

        await button('Link existing')?.trigger('click');
        await flushPromises();
        await body().find('form').trigger('submit');
        await flushPromises();

        expect(put).not.toHaveBeenCalled();
        expect(body().text()).toContain('Choose one from the list.');
    });
});

describe('property file', () => {
    it('opens directions in a new tab without giving it the window', async () => {
        const wrapper = await propertyShow();
        const directions = wrapper.find('a[target="_blank"]');

        expect(directions.attributes('href')).toBe(
            'https://www.google.com/maps/search/?api=1&query=12%20Oak%20Street%2C%20Unit%204%2C%20Houston%2C%20TX%2077002',
        );
        expect(directions.attributes('rel')).toBe('noopener noreferrer');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('offers the next person the co-owner role and links through the customer', async () => {
        requestJson.mockResolvedValue({
            options: [{ uuid: 'other-1', label: 'John Perez', detail: 'john@example.com' }],
        });
        await propertyShow();

        await button('Link existing')?.trigger('click');
        await flushPromises();
        await body().find('input[type="radio"]').setValue(true);
        await body().find('form').trigger('submit');

        expect(put).toHaveBeenCalledWith(
            `/customers/other-1/properties/${PROPERTY}`,
            expect.anything(),
        );
        expect(submitted).toEqual([{ role: 'co_owner' }]);
    });
});

describe('forms', () => {
    it('does not post a customer with no name and no way to reach them', async () => {
        const wrapper = await render(CustomerCreate, {});

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter the first name.');
        expect(wrapper.text()).toContain('Add an email or a phone number.');
    });

    it('registers a property for the customer it came from', async () => {
        const wrapper = await render(PropertyCreate, {
            roles,
            customer: { uuid: CUSTOMER, label: 'Maria Gomez', detail: null },
            googleMapsApiKey: '',
        });

        expect(wrapper.text()).toContain('For Maria Gomez');
        await wrapper.find('input[name="address"]').setValue('5 Elm Road');
        await wrapper.find('input[name="city"]').setValue('Dallas');
        await wrapper.find('input[name="zip_code"]').setValue('75001');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        // The state is still missing.
        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose the state.');
    });

    it('drops the unit only when another address is picked', async () => {
        const wrapper = await render(PropertyEdit, {
            property: { data: property },
            googleMapsApiKey: '',
        });
        const pick = async (address: string, zip_code: string) => {
            wrapper.findComponent(AddressAutocompleteField).vm.$emit('addressSelect', {
                address,
                formatted_address: address,
                zip_code,
                city: 'Houston',
                state: 'TX',
                country: 'United States',
                latitude: 29.7,
                longitude: -95.3,
            });
            await flushPromises();
        };
        const unit = () =>
            (wrapper.find('input[name="address_2"]').element as HTMLInputElement).value;

        await pick('12 Oak Street', '77002');
        expect(unit()).toBe('Unit 4');

        await pick('900 Main Street', '77002');
        expect(unit()).toBe('');
    });

    it('keeps a unit typed before the first pick on a new property', async () => {
        const wrapper = await render(PropertyCreate, {
            roles,
            customer: null,
            googleMapsApiKey: '',
        });

        await wrapper.find('input[name="address_2"]').setValue('Apt 2');
        wrapper.findComponent(AddressAutocompleteField).vm.$emit('addressSelect', {
            address: '900 Main Street',
            formatted_address: '900 Main Street',
            zip_code: '77002',
            city: 'Houston',
            state: 'TX',
            country: 'United States',
            latitude: 29.7,
            longitude: -95.3,
        });
        await flushPromises();

        expect((wrapper.find('input[name="address_2"]').element as HTMLInputElement).value).toBe(
            'Apt 2',
        );
    });
});

describe('pure rules', () => {
    it('keeps a stored value from changing the scheme or adding a mail header', () => {
        expect(mailtoHref('a?bcc=x@example.com')).toBe('mailto:a%3Fbcc%3Dx@example.com');
        expect(telHref('+1 (305) 555-0101')).toBe('tel:+13055550101');
        expect(
            directionsHref({ full_address: 'ignored', latitude: 29.7, longitude: -95.3 }),
        ).toContain('query=29.7%2C-95.3');
        expect(initials('maria', null)).toBe('M');
    });

    it('accepts one way to be reached', () => {
        const values = { ...customerFormValues(), first_name: 'Ana' };

        expect(customerSchema.safeParse(values).success).toBe(false);
        expect(customerSchema.safeParse({ ...values, home_phone: '+13055550101' }).success).toBe(
            true,
        );
    });

    it('reads a ZIP or a ZIP+4 and nothing else', () => {
        const values = {
            ...propertyFormValues(),
            address: '1 A Street',
            city: 'Miami',
            state: 'FL',
        };

        expect(propertySchema.safeParse({ ...values, zip_code: '33101-1234' }).success).toBe(true);
        expect(propertySchema.safeParse({ ...values, zip_code: '3310' }).success).toBe(false);
    });
});
