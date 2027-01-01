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
type VisitOptions = {
    onError?: (errors: Record<string, string>) => void;
    onCancel?: () => void;
    onFinish?: () => void;
};

const {
    post,
    put,
    routerVisit,
    routerPut,
    remove,
    routerPost,
    routerPatch,
    requestJson,
    submitted,
} = vi.hoisted(() => ({
    routerVisit: vi.fn<(url: string, options?: unknown) => void>(),
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, options: unknown) => void>(),
    routerPut: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
    remove: vi.fn<(url: string, options: VisitOptions) => void>(),
    routerPost: vi.fn<(url: string, data: unknown, options?: unknown) => void>(),
    routerPatch: vi.fn<(url: string, data: unknown, options?: unknown) => void>(),
    requestJson: vi.fn<(path: string, options?: { signal?: AbortSignal }) => Promise<unknown>>(),
    /* What each submit would send, after `transform`. */
    submitted: [] as unknown[],
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: {
            on: () => () => undefined,
            visit: routerVisit,
            post: routerPost,
            put: routerPut,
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
            props: { flash: {} },
        }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import CustomerForm from '@/Modules/Customers/components/CustomerForm.vue';
import CustomerCreate from '@/Pages/Customers/Create.vue';
import CustomerEdit from '@/Pages/Customers/Edit.vue';
import CustomerIndex from '@/Pages/Customers/Index.vue';
import CustomerShow from '@/Pages/Customers/Show.vue';
import PropertyCreate from '@/Pages/Properties/Create.vue';
import PropertyEdit from '@/Pages/Properties/Edit.vue';
import PropertyIndex from '@/Pages/Properties/Index.vue';
import PropertyShow from '@/Pages/Properties/Show.vue';
import { HttpRequestError } from '@/lib/http';
import { INTERRUPTED_COPY } from '@/lib/inertia-errors';
import { directionsHref, fullAddress, initials, mailtoHref, telHref } from './contact';
import { customerFormValues, customerSchema, newCustomerSchema } from './schemas/customer';
import {
    coordinateText,
    newPropertySchema,
    propertyFormValues,
    propertySchema,
} from './schemas/property';
import { placeForPreviousOwner, signersByRole, type PropertyRole, type Signer } from './signers';
import { VIEWER_TIME_ZONE, withViewerZone } from './viewerZone';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    submitted.length = 0;
    document.body.innerHTML = '';
    requestJson.mockResolvedValue([]);
});

const CUSTOMER = '0192f0c0-0000-7000-8000-000000000001';
const PROPERTY = '0192f0c0-0000-7000-8000-000000000002';

const customer: Modules.Customers.Data.CustomerData = {
    uuid: CUSTOMER,
    first_name: 'Maria',
    last_name: 'Gomez',
    full_name: 'Maria Gomez',
    email: 'maria@example.com',
    cell_phone: '+13055550101',
    home_phone: null,
    occupation: 'Teacher',
    properties_count: 2,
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
    customers_count: 1,
    created_at: null,
    updated_at: null,
    deleted_at: null,
};

const signer = (uuid: string, name: string, role: PropertyRole): Signer => ({
    customer_uuid: uuid,
    full_name: name,
    role,
    role_label: role,
});

const owner = signer(CUSTOMER, 'Maria Gomez', 'owner');
const coOwner = signer('co-1', 'John Perez', 'co-owner');
const extra = signer('add-1', 'Ana Ruiz', 'additional-signer');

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
    createdFrom: null,
    createdTo: null,
    timezone: null,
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
        customer: {
            data: customer,
            properties: [
                {
                    property_uuid: PROPERTY,
                    address: '12 Oak Street',
                    address2: null,
                    city: 'Houston',
                    state: 'TX',
                    zip_code: '77002',
                    role: 'owner',
                    role_label: 'Owner',
                },
            ],
        },
        canUpdate: true,
        canDelete: true,
        canRestore: false,
        canCreateProperty: true,
        canViewProperties: false,
        ...overrides,
    });

const propertyShow = (signers: Signer[], overrides: Record<string, unknown> = {}) =>
    render(PropertyShow, {
        property: { data: property, customers: signers },
        canUpdate: true,
        canDelete: true,
        canRestore: false,
        canOpenCustomer: false,
        canCreateCustomer: false,
        ...overrides,
    });

/* The list lives in a popover: the dialog only carries the closed select. */
const openCustomerList = async (): Promise<void> => {
    await flushPromises();
    await body().find('[data-field="customer"]').trigger('click');
    await flushPromises();
};

const listed = () => body().findAll('[role="option"]');

const pickFirstResult = async (): Promise<void> => {
    await openCustomerList();
    await listed()[0]?.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();
};

const customerList = (overrides: Record<string, unknown> = {}) =>
    render(CustomerIndex, {
        customers: { data: [customer], current_page: 1, per_page: 15, total: 1 },
        filters: listFilters,
        ...listAbilities,
        ...overrides,
    });

describe('lists', () => {
    it('counts the properties of a customer', async () => {
        const wrapper = await customerList();

        expect(wrapper.text()).toContain('Maria Gomez');
        expect(wrapper.text()).toContain('2');
        expect(hrefs(wrapper)).toContain(`/customers/${CUSTOMER}`);
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('offers no create or open link without the permission', async () => {
        const wrapper = await customerList({ canCreate: false, canView: false });

        expect(hrefs(wrapper)).not.toContain('/customers/create');
        expect(hrefs(wrapper)).not.toContain(`/customers/${CUSTOMER}`);
    });

    it('lists an address with its unit and how many sign for it', async () => {
        const wrapper = await render(PropertyIndex, {
            properties: { data: [property], current_page: 1, per_page: 15, total: 1 },
            filters: { ...listFilters, state: null, country: null, customer: null },
            ...listAbilities,
        });

        expect(wrapper.text()).toContain('12 Oak Street');
        expect(wrapper.text()).toContain('Unit 4');
        expect(wrapper.text()).toContain('Houston, TX 77002');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('marks the name column when the list is in its default order', async () => {
        const wrapper = await customerList({ filters: { ...listFilters, sort: 'last_name' } });
        const name = wrapper.findAll('th').find((header) => header.text() === 'Name');

        expect(name?.attributes('aria-sort')).toBe('ascending');
    });

    it('names each row checkbox after what it selects', async () => {
        const wrapper = await customerList();

        expect(wrapper.find('[role="checkbox"][aria-label="Select Maria Gomez"]').exists()).toBe(
            true,
        );
    });

    it('sends the viewer time zone with a date range, in the visit and the export', async () => {
        const wrapper = await customerList();

        wrapper
            .findComponent(CrudFilters)
            .vm.$emit('change', { created_from: '2026-12-15', created_to: '2026-12-15' });
        await flushPromises();

        const zone = `filter%5Btimezone%5D=${encodeURIComponent(VIEWER_TIME_ZONE)}`;
        const table = wrapper.findComponent(DataTableKit as Component).props() as {
            exportHref: (format: string) => string;
        };

        expect(routerVisit.mock.calls[0]?.[0]).toContain(zone);
        expect(table.exportHref('csv')).toContain(zone);
    });
});

describe('customer file', () => {
    it('lists the properties and offers a new one, without addresses it may not show', async () => {
        const without = await customerShow();

        expect(without.text()).toContain('Your role cannot view property records.');
        expect(hrefs(without)).not.toContain(`/properties/${PROPERTY}`);
        without.unmount();

        const wrapper = await customerShow({ canViewProperties: true });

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
            canCreateProperty: false,
        });

        expect(button('Delete')).toBeUndefined();
        expect(hrefs(wrapper)).not.toContain(`/customers/${CUSTOMER}/edit`);

        await button('Restore')?.trigger('click');

        expect(routerPatch).toHaveBeenCalledWith(
            `/customers/${CUSTOMER}/restore`,
            {},
            expect.anything(),
        );
    });
});

describe('signers of a property', () => {
    it('draws the three places and fills the taken ones', async () => {
        const wrapper = await propertyShow([owner]);

        expect(wrapper.text()).toMatch(/People\s*\(1\)/);
        expect(button('Add co-owner')).toBeDefined();
        expect(button('Add additional signer')).toBeDefined();
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('offers no change without the permission to update', async () => {
        await propertyShow([owner, coOwner], { canUpdate: false });

        expect(button('Add additional signer')).toBeUndefined();
        expect(button('Change owner')).toBeUndefined();
    });

    it('adds a signer to an empty place, never offering someone already on it', async () => {
        requestJson.mockResolvedValue([
            { value: CUSTOMER, label: 'Maria Gomez' },
            { value: 'free-1', label: 'Luis Vega' },
        ]);
        await propertyShow([owner]);

        await button('Add co-owner')?.trigger('click');
        await flushPromises();

        expect(requestJson).toHaveBeenCalledWith('/customers/options', expect.anything());
        await openCustomerList();
        expect(listed().map((option) => option.text())).toEqual(['Luis Vega']);
        await body().find('[data-field="customer"]').trigger('click');

        await pickFirstResult();

        expect(routerPut).toHaveBeenCalledWith(
            `/properties/${PROPERTY}/customers/free-1`,
            { role: 'co-owner' },
            expect.anything(),
        );
    });

    it('says where the current owner goes before replacing them', async () => {
        await propertyShow([owner, coOwner]);

        await button('Change owner')?.trigger('click');
        await flushPromises();

        expect(body().text()).toContain('Maria Gomez moves to additional signer.');
    });

    it('blocks a new owner when all three places are taken', async () => {
        const wrapper = await propertyShow([owner, coOwner, extra]);

        expect(button('Change owner')?.attributes('disabled')).toBeDefined();
        expect(wrapper.text()).toContain('remove someone first');
    });

    it('debounces the search and abandons the requests nobody waits for', async () => {
        const signals: AbortSignal[] = [];
        requestJson.mockImplementation((_path, options) => {
            if (options?.signal) {
                signals.push(options.signal);
            }

            return new Promise(() => undefined);
        });
        const settle = () => new Promise((resolve) => window.setTimeout(resolve, 300));
        await propertyShow([owner]);

        await button('Add co-owner')?.trigger('click');
        await flushPromises();
        await openCustomerList();
        const search = body().find('input[aria-label="Search Customer"]');

        await search.setValue('l');
        await search.setValue('lu');
        await settle();
        await search.setValue('luis');
        await settle();

        expect(requestJson.mock.calls.map(([path]) => path)).toEqual([
            '/customers/options',
            '/customers/options?search=lu',
            '/customers/options?search=luis',
        ]);
        expect(signals.map((signal) => signal.aborted)).toEqual([true, true, false]);

        await button('Cancel')?.trigger('click');
        await settle();

        expect(signals.every((signal) => signal.aborted)).toBe(true);
    });

    it('shows why the server refused', async () => {
        routerPut.mockImplementation((_url, _data, options) =>
            options.onError?.({ role: 'This property already has a co-owner.' }),
        );
        requestJson.mockResolvedValue([{ value: 'free-1', label: 'Luis Vega' }]);
        await propertyShow([owner]);

        await button('Add co-owner')?.trigger('click');
        await pickFirstResult();

        expect(body().text()).toContain('This property already has a co-owner.');
    });

    it('opens directions in a new tab without giving it the window', async () => {
        const wrapper = await propertyShow([owner]);
        const directions = wrapper.find('a[target="_blank"]');

        expect(directions.attributes('href')).toBe(
            'https://www.google.com/maps/search/?api=1&query=12%20Oak%20Street%2C%20Unit%204%2C%20Houston%2C%20TX%2077002',
        );
        expect(directions.attributes('rel')).toBe('noopener noreferrer');
    });
});

describe('destructive actions', () => {
    const dialogButton = (label: string) =>
        body()
            .findAll('[role="dialog"] button')
            .find((candidate) => candidate.text() === label);

    const askToDeleteCustomer = async (): Promise<void> => {
        await customerShow();
        await button('Delete')?.trigger('click');
        await flushPromises();
    };

    const select = async (name: string): Promise<void> => {
        await body().find(`[aria-label="Select ${name}"]`).trigger('click');
        await flushPromises();
    };

    const chooseFromRowMenu = async (name: string, action: string): Promise<void> => {
        await body()
            .find(`button[aria-label="Actions for ${name}"]`)
            .trigger('keydown', { key: 'Enter' });
        await flushPromises();
        await body()
            .findAll('[role="menuitem"]')
            .find((item) => item.text() === action)
            ?.trigger('click');
        await flushPromises();
    };

    it('deletes only once confirmed, and shows a refusal in the dialog', async () => {
        await askToDeleteCustomer();
        expect(remove).not.toHaveBeenCalled();

        await dialogButton('Delete')?.trigger('click');
        expect(remove).toHaveBeenCalledWith(`/customers/${CUSTOMER}`, expect.anything());

        const options = remove.mock.calls[0]?.[1];
        options?.onError?.({ uuids: 'One property would be left without an owner.' });
        options?.onFinish?.();
        await flushPromises();

        expect(body().find('[role="dialog"]').text()).toContain(
            'One property would be left without an owner.',
        );
    });

    it('sends one delete at a time and says when it was interrupted', async () => {
        await askToDeleteCustomer();

        await dialogButton('Delete')?.trigger('click');
        await dialogButton('Delete')?.trigger('click');
        expect(remove).toHaveBeenCalledTimes(1);

        remove.mock.calls[0]?.[1].onCancel?.();
        await flushPromises();

        expect(body().find('[role="dialog"]').text()).toContain(INTERRUPTED_COPY);
    });

    it('bulk deletes the selected rows after a confirmation', async () => {
        await customerList();
        await select('Maria Gomez');

        await button('Delete')?.trigger('click');
        await flushPromises();
        expect(routerPost).not.toHaveBeenCalled();
        await dialogButton('Delete')?.trigger('click');

        expect(routerPost).toHaveBeenCalledWith(
            '/customers/bulk-delete',
            { uuids: [CUSTOMER] },
            expect.anything(),
        );
    });

    it('bulk restores the selected deleted rows', async () => {
        await customerList({
            customers: {
                data: [{ ...customer, deleted_at: '2026-12-02T12:00:00+00:00' }],
                current_page: 1,
                per_page: 15,
                total: 1,
            },
        });
        await select('Maria Gomez');

        await button('Restore')?.trigger('click');

        expect(routerPost).toHaveBeenCalledWith(
            '/customers/bulk-restore',
            { uuids: [CUSTOMER] },
            expect.anything(),
        );
    });

    it('removes a signer after a confirmation', async () => {
        await propertyShow([owner, coOwner]);
        await chooseFromRowMenu('John Perez', 'Remove');
        expect(remove).not.toHaveBeenCalled();

        await dialogButton('Remove')?.trigger('click');

        expect(remove).toHaveBeenCalledWith(
            `/properties/${PROPERTY}/customers/co-1`,
            expect.anything(),
        );
    });

    it('makes a signer the owner after a confirmation', async () => {
        await propertyShow([owner, coOwner]);
        await chooseFromRowMenu('John Perez', 'Make owner');

        await dialogButton('Make owner')?.trigger('click');

        expect(routerPut).toHaveBeenCalledWith(
            `/properties/${PROPERTY}/customers/co-1`,
            { role: 'owner' },
            expect.anything(),
        );
    });
});

describe('forms', () => {
    const newProperty = (initialCustomer: { value: string; label: string } | null) =>
        render(PropertyCreate, {
            initialCustomer,
            googleMapsApiKey: '',
            canCreateCustomer: false,
        });

    it('does not post a customer with no name and no email', async () => {
        const wrapper = await render(CustomerCreate, {});

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter a first name');
        expect(wrapper.text()).toContain('Enter a last name');
        expect(wrapper.text()).toContain('Enter an email address.');
    });

    it('does not post a new customer without a cell phone', async () => {
        const wrapper = await render(CustomerCreate, {});

        await wrapper.find('input[name="first_name"]').setValue('Ana');
        await wrapper.find('input[name="last_name"]').setValue('Ruiz');
        await wrapper.find('input[name="email"]').setValue('ana@example.com');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter a cell phone number.');

        await wrapper.find('input[name="cell_phone"]').setValue('7135550001');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith('/customers', expect.anything());
    });

    it('gives a new property three places and no way to add a fourth', async () => {
        const wrapper = await newProperty({ value: CUSTOMER, label: 'Maria Gomez' });

        expect(wrapper.text()).toContain('2 of 3 places free');
        expect(wrapper.findAll('[data-field="customers"] > li')).toHaveLength(3);
    });

    it('asks for the owner before it creates a property', async () => {
        const wrapper = await newProperty(null);

        await wrapper.find('input[name="address"]').setValue('5 Elm Road');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose the owner of this property.');
    });

    it('creates a property with the customer it came from as owner', async () => {
        const wrapper = await newProperty({ value: CUSTOMER, label: 'Maria Gomez' });

        await wrapper.find('input[name="address"]').setValue('5 Elm Road');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith('/properties', expect.anything());
        expect(submitted[0]).toMatchObject({
            address: '5 Elm Road',
            customers: [{ customer_uuid: CUSTOMER, role: 'owner' }],
        });
    });

    it('sends only the address when a property is edited', async () => {
        const wrapper = await render(PropertyEdit, { property, googleMapsApiKey: '' });

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(put).toHaveBeenCalledWith(`/properties/${PROPERTY}`, expect.anything());
        expect(submitted[0]).not.toHaveProperty('customers');
    });

    it('drops the unit only when another address is picked', async () => {
        const wrapper = await render(PropertyEdit, { property, googleMapsApiKey: '' });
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
});

describe('customer picker', () => {
    const openDialog = async (canCreateCustomer = false) => {
        await propertyShow([owner], { canCreateCustomer });
        await button('Add co-owner')?.trigger('click');
        await flushPromises();
    };
    const type = (name: string, value: string) =>
        body().find(`input[name="${name}"]`).setValue(value);
    const fillNewCustomer = async (): Promise<void> => {
        await button('Create new customer')?.trigger('click');
        await flushPromises();
        await type('first_name', 'ana');
        await type('last_name', 'ruiz');
        await type('email', 'ana@example.com');
        await type('cell_phone', '7135550004');
    };

    it('keeps the customers behind the select, however many there are', async () => {
        requestJson.mockResolvedValue(
            Array.from({ length: 20 }, (_, i) => ({ value: `c-${i}`, label: `Customer ${i}` })),
        );
        await openDialog();

        expect(listed()).toHaveLength(0);
        await openCustomerList();
        expect(listed()).toHaveLength(20);
    });

    it('asks for a choice before it saves', async () => {
        await openDialog();

        await body().find('form').trigger('submit');
        await flushPromises();

        expect(routerPut).not.toHaveBeenCalled();
        expect(body().text()).toContain('Choose a customer from the list.');
    });

    it('offers a new customer only to someone who may create one', async () => {
        await openDialog();

        expect(button('Create new customer')).toBeUndefined();
    });

    it('requires both names of a new customer', async () => {
        await openDialog(true);
        await button('Create new customer')?.trigger('click');
        await flushPromises();

        await body().find('form').trigger('submit');
        await flushPromises();

        expect(body().text()).toContain('Enter a first name');
        expect(body().text()).toContain('Enter a last name');
        expect(requestJson).not.toHaveBeenCalledWith('/customers', expect.anything());
    });

    it('creates a customer and selects them for the place', async () => {
        await openDialog(true);
        requestJson.mockResolvedValue({ value: 'new-1', label: 'Ana Ruiz' });
        await fillNewCustomer();

        await body().find('form').trigger('submit');
        await flushPromises();

        expect(requestJson).toHaveBeenCalledWith('/customers', {
            method: 'POST',
            body: {
                first_name: 'Ana',
                last_name: 'Ruiz',
                email: 'ana@example.com',
                cell_phone: '+17135550004',
            },
        });
        expect(body().find('[data-field="customer"]').text()).toBe('Ana Ruiz');

        await body().find('form').trigger('submit');
        await flushPromises();

        expect(routerPut).toHaveBeenCalledWith(
            `/properties/${PROPERTY}/customers/new-1`,
            { role: 'co-owner' },
            expect.anything(),
        );
    });

    it('shows the field error of a customer the server refused', async () => {
        await openDialog(true);
        requestJson.mockRejectedValue(
            new HttpRequestError('Invalid', 422, { email: 'The email has already been taken.' }),
        );
        await fillNewCustomer();

        await body().find('form').trigger('submit');
        await flushPromises();

        expect(body().text()).toContain('The email has already been taken.');
    });
});

describe('pure rules', () => {
    it('adds the zone to a date range, drops it when cleared and leaves other filters', () => {
        expect(withViewerZone({ created_from: '2026-12-15', created_to: null })).toHaveProperty(
            'timezone',
            VIEWER_TIME_ZONE,
        );
        expect(withViewerZone({ created_from: null, created_to: null })).toHaveProperty(
            'timezone',
            null,
        );
        expect(withViewerZone({ state: 'TX' })).toEqual({ state: 'TX' });
    });

    it('keeps a stored value from changing the scheme or adding a mail header', () => {
        expect(mailtoHref('a?bcc=x@example.com')).toBe('mailto:a%3Fbcc%3Dx@example.com');
        expect(telHref('+1 (305) 555-0101')).toBe('tel:+13055550101');
        expect(directionsHref({ ...property, latitude: '29.7', longitude: '-95.3' })).toContain(
            'query=29.7%2C-95.3',
        );
        expect(initials('maria', null)).toBe('M');
    });

    it('writes an address with whatever part of it is on file', () => {
        expect(fullAddress({ ...property, address2: null, city: null, zip_code: null })).toBe(
            '12 Oak Street, TX',
        );
    });

    it('requires an email for a customer', () => {
        const values = { ...customerFormValues(), first_name: 'Ana', last_name: 'Ruiz' };

        expect(customerSchema.safeParse(values).success).toBe(false);
        expect(customerSchema.safeParse({ ...values, email: 'ana@example.com' }).success).toBe(
            true,
        );
    });

    it('wants a cell phone for a new customer only', () => {
        const values = {
            ...customerFormValues(),
            first_name: 'Ana',
            last_name: 'Ruiz',
            email: 'ana@example.com',
        };

        expect(newCustomerSchema.safeParse(values).success).toBe(false);
        expect(newCustomerSchema.safeParse({ ...values, cell_phone: '+17135550001' }).success).toBe(
            true,
        );
    });

    it('reads a ZIP the server accepts and keeps coordinates to seven decimals', () => {
        const values = { ...propertyFormValues(), address: '1 A Street' };

        expect(propertySchema.safeParse({ ...values, zip_code: '33101-1234' }).success).toBe(true);
        expect(propertySchema.safeParse({ ...values, zip_code: '33101*' }).success).toBe(false);
        expect(newPropertySchema.safeParse(values).success).toBe(false);
        expect(coordinateText(29.760426701234)).toBe('29.7604267');
    });

    it('sends the previous owner to the place the new one leaves, or the first free one', () => {
        expect(placeForPreviousOwner([owner], null)).toBe('co-owner');
        expect(placeForPreviousOwner([owner, extra], 'add-1')).toBe('additional-signer');
        expect(placeForPreviousOwner([owner, coOwner], null)).toBe('additional-signer');
        expect(placeForPreviousOwner([owner, coOwner, extra], null)).toBeNull();
    });

    it('lists both people of an imported record that shares a role', () => {
        const places = signersByRole([owner, coOwner, signer('co-2', 'Eva Cruz', 'co-owner')]);

        expect(places.map((place) => place.holders.length)).toEqual([1, 2, 0]);
    });
});

describe('stale saves and typing', () => {
    const LATER = '2026-12-02T09:00:00+00:00';
    const OPENED = '2026-12-01T12:00:00+00:00';
    const STALE = 'Someone else saved this record after you opened it.';
    const submit = async (wrapper: Awaited<ReturnType<typeof render>>): Promise<void> => {
        await wrapper.find('form').trigger('submit');
        await flushPromises();
    };

    it('sends the customer version it opened with, even after the props refresh', async () => {
        const wrapper = await render(CustomerEdit, {
            customer: { ...customer, updated_at: OPENED },
        });

        await wrapper.setProps({ customer: { ...customer, updated_at: LATER } });
        await submit(wrapper);

        expect(submitted[0]).toMatchObject({ updated_at: OPENED });
    });

    it('sends the property version it opened with, even after the props refresh', async () => {
        const wrapper = await render(PropertyEdit, {
            property: { ...property, updated_at: OPENED },
            googleMapsApiKey: '',
        });

        await wrapper.setProps({ property: { ...property, updated_at: LATER } });
        await submit(wrapper);

        expect(submitted[0]).toMatchObject({ updated_at: OPENED });
    });

    it('says why a stale save was refused', async () => {
        put.mockImplementationOnce(() => undefined);
        const wrapper = await render(CustomerEdit, { customer });
        const form = wrapper.findComponent(CustomerForm).vm as unknown as {
            $: { setupState: { form: { setError: (field: string, message: string) => void } } };
        };

        form.$.setupState.form.setError('updated_at', STALE);
        await flushPromises();

        expect(wrapper.find('[role="alert"]').text()).toContain(STALE);
    });

    it('capitalizes names and the occupation as they are typed', async () => {
        const wrapper = await render(CustomerCreate, {});
        const typed = async (name: string, value: string): Promise<string> => {
            const input = wrapper.get(`input[name="${name}"]`);
            await input.setValue(value);

            return (input.element as HTMLInputElement).value;
        };

        expect(await typed('first_name', 'maria josé')).toBe('Maria José');
        expect(await typed('last_name', "o'brien")).toBe("O'Brien");
        expect(await typed('occupation', 'HVAC technician')).toBe('HVAC Technician');
    });

    it('holds the property delete while a signer change is saving', async () => {
        await propertyShow([owner, coOwner]);
        const remove = () => button('Delete')?.attributes('disabled');
        expect(remove()).toBeUndefined();

        await body()
            .find('button[aria-label="Actions for John Perez"]')
            .trigger('keydown', { key: 'Enter' });
        await flushPromises();
        await body()
            .findAll('[role="menuitem"]')
            .find((item) => item.text() === 'Move to additional signer')
            ?.trigger('click');
        await flushPromises();

        // The mocked visit never finishes, so the change is still saving.
        expect(remove()).toBeDefined();
    });
});
