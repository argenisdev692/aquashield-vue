// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { Trash2, UserRound } from '@lucide/vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Component } from 'vue';
import { HttpRequestError } from '@/lib/http';
import { a11yViolations } from '@/test/a11y';

type VisitOptions = {
    onSuccess?: () => void;
    onFinish?: () => void;
    onError?: (errors: Record<string, string>) => void;
    onHttpException?: (response: { status: number }) => void;
};

const { routerPost, routerPut, routerDelete, routerPatch, requestJson, submitted, poll, forms } =
    vi.hoisted(() => ({
        routerPost: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
        routerPut: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
        routerDelete: vi.fn<(url: string, options: VisitOptions) => void>(),
        routerPatch: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
        requestJson:
            vi.fn<(path: string, options?: { signal?: AbortSignal }) => Promise<unknown>>(),
        /** What `useForm` sends: the address, the transformed data and the visit options. */
        submitted: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
        poll: { start: vi.fn<() => void>(), stop: vi.fn<() => void>() },
        forms: [] as { processing: boolean }[],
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
            put: routerPut,
            patch: routerPatch,
            delete: routerDelete,
        },
        useForm: (data: Record<string, string>) => {
            const form = actual.useForm(data);
            let shape = (values: unknown): unknown => values;
            const send = (url: string, options: VisitOptions): void =>
                submitted(url, shape(form.data()), options);

            forms.push(form);

            return Object.assign(form, {
                post: send,
                put: send,
                transform: (callback: (values: unknown) => unknown) => {
                    shape = callback;

                    return form;
                },
            });
        },
        usePoll: () => poll,
        usePage: () => ({ url: '/claims', props: { flash: {}, errors: {} } }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import ClaimEditForm from '@/Modules/Claims/components/ClaimEditForm.vue';
import ClaimErrorSummary from '@/Modules/Claims/components/ClaimErrorSummary.vue';
import ClaimIcon from '@/Modules/Claims/components/ClaimIcon.vue';
import ClaimShow from '@/Modules/Claims/components/ClaimShow.vue';
import ClaimWizard from '@/Modules/Claims/components/ClaimWizard.vue';
import CompanyFields from '@/Modules/Claims/components/CompanyFields.vue';
import ReviewStep from '@/Modules/Claims/components/ReviewStep.vue';
import ClaimIndex from '@/Pages/Claims/Index.vue';
import {
    errorTarget,
    SIGNER_ROLES,
    stepOfField,
    type ClaimDetail,
    type StepId,
} from './definitions';
import {
    claimSchema,
    claimValues,
    emptyClaim,
    toCreatePayload,
    toUpdatePayload,
    type ClaimFormValues,
} from './schemas/claim';

const NEW_PERSON = {
    first_name: 'Maria',
    last_name: 'Lopez',
    email: 'maria.lopez@example.com',
    cell_phone: '(713) 555-0142',
};

const filled = (): ClaimFormValues => ({
    ...emptyClaim(),
    claimant: { uuid: '', draft: NEW_PERSON, label: 'Maria Lopez' },
    co_owner: { uuid: 'c-2', draft: null, label: 'Carlos Lopez' },
    new_property: { ...emptyClaim().new_property, address: '10 Main St' },
    insurance_company: {
        uuid: '',
        draft: { name: 'Acme Mutual', phone: '', email: '', website: '', address: '' },
        label: 'Acme Mutual',
    },
    public_company: { uuid: 'p-1', draft: null, label: 'Claim Helpers' },
    policy_number: 'POL-1',
    claim_status_uuid: 's-1',
    type_damage_uuid: 't-1',
});

const issues = (step: Parameters<typeof claimSchema>[0], values: ClaimFormValues): string[] => {
    const result = claimSchema(step).safeParse(values);

    return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

const DETAIL: ClaimDetail = {
    summary: {
        uuid: 'claim-1',
        claim_internal_id: 'AQ-000123',
        claim_number: null,
        policy_number: 'POL-1',
        date_of_loss: null,
        claim_status: { value: 's-1', label: 'Drafting' },
        claim_status_color: null,
        type_damage: { value: 't-1', label: 'Water damage' },
        customer: { value: 'c-1', label: 'Maria Lopez' },
        property: { value: 'h-1', label: '10 Main St' },
        insurance_company: { value: 'i-1', label: 'Acme Mutual' },
        referred_by: { value: 'u-1', label: 'John Doe' },
        created_at: null,
        updated_at: '2026-12-17T10:00:00+00:00',
        deleted_at: null,
    },
    customer_email: 'maria.lopez@example.com',
    customer_cell_phone: '+17135550142',
    public_company: null,
    mortgage_company: null,
    description_of_loss: null,
    damage_description: null,
    scope_of_work: null,
    number_of_floors: null,
    claim_date: null,
    work_date: null,
    customer_reviewed: null,
    causes_of_loss: [],
    alliances: [],
    public_adjuster: null,
    agreement_ready: false,
    signers: [{ customer_uuid: 'c-1', name: 'Maria Lopez', role: 'owner', is_claimant: true }],
};

const MANAGER = {
    claim: DETAIL,
    canUpdate: false,
    canDelete: false,
    canRestore: false,
    canAssignPublicAdjuster: true,
};
const READER = { ...MANAGER, canAssignPublicAdjuster: false };
const READY: ClaimDetail = { ...DETAIL, agreement_ready: true };

const render = (component: Component, props: Record<string, unknown>) =>
    mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });

/** Lets promises, the query cache and Vue's scheduler settle. */
const settle = async (): Promise<void> => {
    for (let round = 0; round < 3; round += 1) {
        await flushPromises();
        await nextTick();
    }
};

const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document.body) =>
    Array.from(root.querySelectorAll<T & Element>(selector)) as T[];

const one = <T extends Element = HTMLElement>(
    selector: string,
    root: ParentNode = document.body,
): T => {
    const [first] = all<T>(selector, root);

    if (first === undefined) {
        throw new Error(`Nothing matches ${selector}`);
    }

    return first;
};

const text = (element: Element): string => (element.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The accessible name, as far as these screens use it. */
const nameOf = (element: Element): string => element.getAttribute('aria-label') ?? text(element);

const named = (selector: string, name: string | RegExp, root?: ParentNode): HTMLElement => {
    const found = all(selector, root).find((element) =>
        typeof name === 'string' ? nameOf(element) === name : name.test(nameOf(element)),
    );

    if (found === undefined) {
        throw new Error(
            `No ${selector} named ${String(name)}. Found: ${all(selector, root).map(nameOf).join(' | ')}`,
        );
    }

    return found;
};

const button = (name: string | RegExp, root?: ParentNode) => named('button', name, root);
const heading = (name: string | RegExp) => named('h1, h2, h3, h4', name);

const click = async (element: HTMLElement): Promise<void> => {
    element.click();
    await settle();
};

const type = async (control: HTMLElement, value: string): Promise<void> => {
    const input = control as HTMLInputElement;

    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
};

const field = (name: string): HTMLInputElement => one<HTMLInputElement>(`[name="${name}"]`);

const byLabel = (label: RegExp, root: ParentNode): HTMLElement => {
    const match = all<HTMLLabelElement>('label', root).find((item) => label.test(text(item)));
    const control = match === undefined ? null : document.getElementById(match.htmlFor);

    if (control === null) {
        throw new Error(`No control labelled ${String(label)}`);
    }

    return control;
};

const key = async (element: HTMLElement, pressed: string): Promise<void> => {
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: pressed, bubbles: true, cancelable: true }),
    );
    await settle();
};

const choose = async (name: string, option: string): Promise<void> => {
    await key(one(`[data-field="${name}"]`), 'Enter');
    await key(named('[role="option"]', option), 'Enter');
};

const shown = (name: string): string => text(one(`[data-field="${name}"]`));

/** The summary at the top; a field's own message is an alert too. */
const errorSummary = (): HTMLElement =>
    named('[role="alert"]', /please fix the following/i) as HTMLElement;

const dialog = (): HTMLElement => one('[role="dialog"]');

const addCustomer = async (): Promise<void> => {
    await click(button('Choose customer'));
    await type(byLabel(/first name/i, dialog()), 'Maria');
    await type(byLabel(/last name/i, dialog()), 'Lopez');
    await type(byLabel(/email address/i, dialog()), 'maria.lopez@example.com');
    await type(byLabel(/mobile phone/i, dialog()), '7135550142');
    await click(button('Add customer', dialog()));
};

const stepButton = (name: RegExp) => button(name, one('[aria-label="Claim steps"]', document.body));

const currentStep = (): string =>
    text(one('[aria-label="Claim steps"] [aria-current="step"]', document.body));

/** Files a new customer and a new property, and stops on the companies step. */
const reachCompanies = async (): Promise<void> => {
    await addCustomer();
    await click(button(/continue to property/i));
    await type(field('property.address'), '10 Main St');
    await click(button(/continue to companies/i));
};

const answerCatalogs = (): void => {
    requestJson.mockImplementation(async (path: string) => {
        if (path.includes('claim-statuses')) {
            return [{ value: 's-1', label: 'Open' }];
        }

        return path.includes('type-damages') ? [{ value: 't-1', label: 'Water' }] : [];
    });
};

/** Walks a new claim to its review; the catalogues must answer. */
const reachReview = async (): Promise<void> => {
    await reachCompanies();
    await click(button(/continue to claim details/i));
    await type(field('policy_number'), 'POL-1');
    await choose('claim_status_uuid', 'Open');
    await choose('type_damage_uuid', 'Water');
    await click(button(/continue to damage/i));
    await click(button(/continue to review/i));
};

const wizard = async () => {
    const wrapper = render(ClaimWizard, { canAssign: false });
    await settle();

    return wrapper;
};

const editForm = async (claim: ClaimDetail = DETAIL) => {
    const wrapper = render(ClaimEditForm, { claim, canAssign: false });
    await settle();

    return wrapper;
};

const submitForm = async (): Promise<void> => {
    one<HTMLFormElement>('form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
    );
    await settle();
};

const formApi = (data: ClaimFormValues, setField = vi.fn<(f: string, v: unknown) => void>()) => ({
    data,
    errorFor: () => undefined,
    setField,
    clearErrors: () => undefined,
    disabled: false,
});

const NO_CATALOGS = { statuses: [], damageTypes: [], causes: [], alliances: [] };

beforeAll(() => {
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
});

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    forms.length = 0;
    document.body.innerHTML = '';
    requestJson.mockResolvedValue([]);
});

describe('claim payloads', () => {
    it('asks each step only for its own fields', () => {
        expect(issues('customer', emptyClaim())).toEqual(['customer_uuid']);
        expect(issues('property', emptyClaim())).toEqual(['property.address']);
        expect(issues('companies', emptyClaim())).toEqual([]);
        expect(issues('details', emptyClaim())).toEqual([
            'policy_number',
            'claim_status_uuid',
            'type_damage_uuid',
        ]);
        expect(issues('review', filled())).toEqual([]);
    });

    it('wants a role when a new customer joins an existing property', () => {
        const values: ClaimFormValues = {
            ...filled(),
            property_mode: 'existing',
            property_uuid: 'h-1',
        };

        expect(issues('property', values)).toEqual(['customer_role']);
        expect(issues('property', { ...values, customer_role: 'co-owner' })).toEqual([]);
    });

    it('sends new people and companies inline and existing ones by uuid', () => {
        const payload = toCreatePayload(filled());

        expect(payload).toMatchObject({
            customer: NEW_PERSON,
            property: { address: '10 Main St' },
            signers: [{ role: 'co-owner', customer_uuid: 'c-2' }],
            insurance_company: { insurance_company_name: 'Acme Mutual' },
            public_company_uuid: 'p-1',
        });
        expect(payload).not.toHaveProperty('customer_uuid');
        expect(payload).not.toHaveProperty('property_uuid');
        expect(payload).not.toHaveProperty('mortgage_company_uuid');
        expect(payload).not.toHaveProperty('customer_role');
        // The server numbers and dates a new claim; the insurer's number has no field.
        expect(payload).not.toHaveProperty('claim_internal_id');
        expect(payload).not.toHaveProperty('claim_number');
        expect(payload).not.toHaveProperty('claim_date');
        expect(payload).not.toHaveProperty('work_date');
    });

    it('updates only what changed and clears a removed company', () => {
        const opened = claimValues(DETAIL);
        const payload = toUpdatePayload(
            { ...opened, insurance_company: null },
            opened,
            DETAIL.summary.updated_at,
        );

        expect(payload).toMatchObject({
            insurance_company_uuid: null,
            updated_at: DETAIL.summary.updated_at,
        });
        expect(payload).not.toHaveProperty('customer_uuid');
        expect(payload).not.toHaveProperty('property_uuid');
        expect(payload).not.toHaveProperty('customer');
        expect(payload).toMatchObject({ claim_date: null, work_date: null });
        expect(payload).not.toHaveProperty('claim_internal_id');
        expect(payload).not.toHaveProperty('claim_number');
    });

    it('sends a refused field back to the step that shows it', () => {
        expect(stepOfField('customer.email')).toBe('customer');
        expect(stepOfField('signers.0.customer.cell_phone')).toBe('customer');
        expect(stepOfField('customer_role')).toBe('property');
        expect(stepOfField('property.address')).toBe('property');
        expect(stepOfField('insurance_company.insurance_company_name')).toBe('companies');
        expect(stepOfField('claim_internal_id')).toBe('review');
        expect(stepOfField('claim_date')).toBe('details');
        expect(stepOfField('cause_of_loss_uuids.0')).toBe('damage');
    });
});

describe('claim wizard', () => {
    it('holds a step until it is valid, keeping a new customer in the draft', async () => {
        const wrapper = await wizard();

        await submitForm();
        expect(wrapper.text()).toContain('Choose or add the customer');
        expect(wrapper.text()).toContain('Step 1 of 6');

        await addCustomer();

        expect(all('[role="dialog"]')).toHaveLength(0);
        expect(wrapper.text()).toContain('Maria Lopez');
        // Nothing was written: the person travels with the claim.
        expect(submitted).not.toHaveBeenCalled();
        expect(routerPost).not.toHaveBeenCalled();
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);

        await click(button(/continue to property/i));

        expect(wrapper.text()).toContain('Step 2 of 6');
    }, 20_000);

    it('adds a company that is not listed from the shared dialog', async () => {
        const setField = vi.fn<(f: string, v: unknown) => void>();
        render(CompanyFields, {
            form: formApi(emptyClaim(), setField),
            errors: {},
            alliances: [],
        });
        await settle();

        await click(button('Choose insurance company'));
        await click(named('label', 'Not listed', dialog()));
        await type(byLabel(/company name/i, dialog()), 'Acme Mutual');
        await click(button('Add company', dialog()));

        expect(setField).toHaveBeenCalledWith('insurance_company', {
            uuid: '',
            draft: { name: 'Acme Mutual', phone: '', email: '', website: '', address: '' },
            label: 'Acme Mutual',
        });
    });

    it('offers an Edit button for every step on the review', async () => {
        const wrapper = render(ReviewStep, { form: formApi(filled()), catalogs: NO_CATALOGS });
        await settle();

        for (const step of ['customer', 'property', 'companies', 'claim details', 'damage']) {
            await click(button(`Edit ${step}`));
        }

        expect(wrapper.emitted('edit')?.map(([step]) => step as StepId)).toEqual([
            'customer',
            'property',
            'companies',
            'details',
            'damage',
        ]);
    });
});

describe('claim validation', () => {
    it('marks the alliance field at fault, not only the block', async () => {
        await wizard();
        await reachCompanies();

        await click(button(/add alliance company/i));
        await click(button(/continue to claim details/i));

        expect(
            one('[data-field="alliances.0.alliance_company_uuid"]').getAttribute('aria-invalid'),
        ).toBe('true');
        expect(field('alliances.0.assignment_date').getAttribute('aria-invalid')).toBe('true');
        // The summary names each row field once, instead of repeating one message.
        const names = all('button', errorSummary()).map(nameOf);

        expect(names.some((name) => name.startsWith('Alliance 1 company'))).toBe(true);
        expect(names.some((name) => name.startsWith('Alliance 1 assignment date'))).toBe(true);
        expect(names.some((name) => /^alliance companies/i.test(name))).toBe(false);
    }, 20_000);

    it('opens the step that blocks Create claim and focuses its error summary', async () => {
        answerCatalogs();
        await wizard();
        await reachReview();

        // The stepper moves without checking, so a step can be left invalid.
        await click(stepButton(/claim details/i));
        await type(field('policy_number'), '');
        await click(stepButton(/review/i));
        await click(button(/create claim/i));

        expect(currentStep()).toContain('Claim details');
        expect(field('policy_number').getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(errorSummary());
        expect(submitted).not.toHaveBeenCalled();
    }, 20_000);

    it('focuses the reason when a save fails without a validation answer', async () => {
        answerCatalogs();
        await wizard();
        await reachReview();

        // The wizard's own form is built before the ones inside its dialogs.
        const form = forms[0];
        submitted.mockImplementationOnce(() => {
            if (form !== undefined) {
                form.processing = true;
            }
        });
        await click(button(/create claim/i));
        const options = submitted.mock.calls[0]?.[2];
        // First while the request is in flight, then when it has ended.
        options?.onHttpException?.({ status: 500 });
        await settle();

        if (form !== undefined) {
            form.processing = false;
        }

        options?.onHttpException?.({ status: 403 });
        await settle();

        expect(document.activeElement).toBe(named('[role="alert"]', /no longer have permission/i));
    }, 20_000);
});

describe('claim lists', () => {
    it('keeps the saved choices named when a list does not hold them', async () => {
        await editForm({
            ...DETAIL,
            causes_of_loss: [{ value: 'k-1', label: 'Burst pipe' }],
            alliances: [
                {
                    alliance_company: { value: 'a-1', label: 'Partner Co' },
                    assignment_date: '2026-12-01',
                },
            ],
        });

        expect(shown('claim_status_uuid')).toContain('Drafting');
        expect(shown('type_damage_uuid')).toContain('Water damage');
        expect(shown('cause_of_loss_uuids')).toContain('Burst pipe');
        expect(shown('alliances.0.alliance_company_uuid')).toContain('Partner Co');
    });

    it('says a list is loading instead of asking for a choice', async () => {
        requestJson.mockImplementation(() => new Promise(() => undefined));
        await wizard();
        await reachCompanies();
        await click(button(/continue to claim details/i));

        expect(shown('claim_status_uuid')).toContain('Loading');
        expect(shown('type_damage_uuid')).toContain('Loading');
    }, 20_000);

    it('offers a retry on the edit form when a list fails', async () => {
        requestJson.mockRejectedValue(new Error('down'));
        const wrapper = await editForm();

        await vi.waitFor(
            () => expect(wrapper.text()).toContain('Some lists could not be loaded.'),
            {
                timeout: 8_000,
            },
        );
        expect(button('Try again')).toBeTruthy();
    }, 15_000);
});

describe('claim error summary', () => {
    it('names a nested server field and focuses the control that holds it', async () => {
        const Host = defineComponent({
            setup: () => () =>
                h('form', [
                    h(ClaimErrorSummary, {
                        errors: {
                            'customer.email': 'Taken.',
                            'signers.0.customer_uuid': 'Gone.',
                        },
                        nested: {},
                        values: filled(),
                        submitAttempts: 0,
                    }),
                    h('button', { type: 'button', 'data-field': 'customer_uuid' }, 'claimant row'),
                    h('button', { type: 'button', 'data-field': 'co_owner' }, 'co-owner row'),
                ]),
        });
        render(Host, {});
        await settle();

        await click(button(/^customer email.*taken/i));
        expect(document.activeElement?.textContent).toBe('claimant row');

        await click(button(/^co-owner.*gone/i));
        expect(document.activeElement?.textContent).toBe('co-owner row');
    });

    it.each([
        ['policy_number', 'Policy number', 'policy_number'],
        ['property.city', 'Property city', 'property.city'],
        ['property.latitude', 'Property', 'property.address'],
        [
            'insurance_company.insurance_company_name',
            'Insurance company name',
            'insurance_company_uuid',
        ],
        [
            'alliances.0.assignment_date',
            'Alliance 1 assignment date',
            'alliances.0.assignment_date',
        ],
        ['signers.0.customer.cell_phone', 'Co-owner mobile phone', 'co_owner'],
        ['cause_of_loss_uuids.0', 'Causes of loss', 'cause_of_loss_uuids'],
    ])('labels %s and points at its control', (path, label, control) => {
        expect(errorTarget(path, [SIGNER_ROLES[0]])).toEqual({ label, control });
    });
});

describe('claim screen', () => {
    const show = async (props: Record<string, unknown>) => {
        const wrapper = render(ClaimShow, props);
        await settle();

        return wrapper;
    };

    it('names what is not recorded yet instead of inventing it', async () => {
        const wrapper = await show(READER);

        expect(heading('Claim #AQ-000123')).toBeTruthy();
        expect(heading('Claim progress')).toBeTruthy();
        // No estimate permission: no estimate action at all.
        expect(all('button, a').filter((item) => /estimate/i.test(nameOf(item)))).toEqual([]);
        expect(wrapper.text()).not.toContain('$');
    });

    it('shows the scope sheet front photo as the property, or the illustration', async () => {
        const wrapper = await show(READER);

        expect(all('img[src="/img/house.webp"]')).toHaveLength(1);

        await wrapper.setProps({
            propertyPhotoUrl: '/front.webp',
            scopeSheetPhotos: ['/kitchen.webp', '/hall.webp'],
        });
        await settle();

        expect(one('img[alt="Front of the property"]').getAttribute('src')).toBe('/front.webp');
        expect(all('img[alt="Damage 2"]').length).toBeGreaterThan(0);
    });

    it.each([
        {
            kind: 'estimate',
            props: { estimateCount: 0, canCreateEstimate: true },
            ready: { estimateReady: true },
            hint: 'Register the scope sheet to generate the estimate.',
        },
        {
            kind: 'invoice',
            props: { invoiceCount: 0, canCreateInvoice: true },
            ready: { invoiceReady: true },
            hint: 'Approve an estimate to generate the invoice.',
        },
    ])('generates an $kind only once it may exist', async ({ kind, props, ready, hint }) => {
        const wrapper = await show({ ...READER, ...props });
        const blocked = button(`Generate ${kind}`) as HTMLButtonElement;

        expect(blocked.disabled).toBe(true);
        expect(text(document.getElementById(blocked.getAttribute('aria-describedby') ?? '')!)).toBe(
            hint,
        );

        await wrapper.setProps(ready);

        expect(named('a', `Generate ${kind}`).getAttribute('href')).toBe(
            `/${kind}s/create?claim=claim-1`,
        );
    });

    it('opens the one estimate, or the list when there are several', async () => {
        const wrapper = await show({
            ...READER,
            latestEstimateUuid: 'estimate-1',
            estimateCount: 1,
        });

        expect(named('a', 'View estimate').getAttribute('href')).toBe('/estimates/estimate-1');

        await wrapper.setProps({ estimateCount: 2 });

        expect(named('a', 'View estimates (2)').getAttribute('href')).toBe(
            '/estimates?filter[claim]=claim-1',
        );
    });

    it('says where the estimate and the invoice stand in the progress', async () => {
        const wrapper = await show(READER);
        const stage = (name: string): string =>
            text(all('ol li').find((item) => text(item).startsWith(name))!).slice(name.length);

        expect(stage('Estimate')).toBe('Not available');

        await wrapper.setProps({ estimateCount: 2, estimateApproved: true, invoiceCount: 0 });

        expect(stage('Estimate')).toBe('Approved');
        expect(stage('Invoice')).toBe('Pending');
    });

    it('keeps the focus on the claim when Restore takes its own button away', async () => {
        await show({ ...READER, canRestore: true });

        await click(button('Restore claim'));
        routerPatch.mock.calls[0]?.[2]?.onSuccess?.();
        await settle();

        expect(document.activeElement).toBe(heading('Claim #AQ-000123'));
    });

    it('keeps the focus on the claim after it is deleted', async () => {
        const wrapper = await show({ ...READER, canDelete: true });

        await click(button('Delete claim'));
        await click(button('Delete', dialog()));
        // The server answers with a claim that can no longer be deleted.
        await wrapper.setProps({ canDelete: false });
        routerDelete.mock.calls[0]?.[1]?.onSuccess?.();
        routerDelete.mock.calls[0]?.[1]?.onFinish?.();

        await vi.waitFor(() => expect(document.activeElement).toBe(heading('Claim #AQ-000123')));
    });

    it('lets a manager ask for the missing agreement', async () => {
        const wrapper = await show({ ...MANAGER, canUpdate: true, canDelete: true });

        await click(button('Generate agreement'));

        expect(routerPost).toHaveBeenCalledWith('/claims/claim-1/agreement', {}, expect.anything());
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);
    });
});

describe('claim documents', () => {
    const show = async (claim: ClaimDetail = DETAIL) => {
        const wrapper = render(ClaimShow, { ...MANAGER, claim });
        await settle();

        return wrapper;
    };

    const askForAgreement = async (): Promise<void> => {
        await click(button('Generate agreement'));
        routerPost.mock.calls[0]?.[2]?.onSuccess?.();
        await nextTick();
    };

    it('asks again until the requested agreement is there', async () => {
        const wrapper = await show();
        expect(poll.start).not.toHaveBeenCalled();

        await askForAgreement();

        expect(poll.start).toHaveBeenCalledTimes(1);
        expect(wrapper.text()).toContain('This page updates by itself.');

        await wrapper.setProps({ claim: READY });
        await settle();

        expect(poll.stop).toHaveBeenCalled();
        expect(wrapper.text()).toContain('Your document is ready.');
    });

    it('stops asking after two minutes and says so', async () => {
        const wrapper = await show();
        await click(button('Generate agreement'));
        vi.useFakeTimers();

        routerPost.mock.calls[0]?.[2]?.onSuccess?.();
        await nextTick();
        vi.advanceTimersByTime(120_000);
        await nextTick();

        expect(poll.stop).toHaveBeenCalled();
        expect(wrapper.text()).toContain('still not ready');
    });

    it('says why a download failed', async () => {
        requestJson.mockRejectedValue(new HttpRequestError('Too Many Attempts.', 429));
        const wrapper = await show(READY);

        await click(button('Download agreement'));

        expect(wrapper.text()).toMatch(/too many attempts\. wait a minute/i);
    });

    it('drops a download when the person leaves the page', async () => {
        let signal: AbortSignal | undefined;
        requestJson.mockImplementation((_path, options) => {
            signal = options?.signal;

            return new Promise(() => undefined);
        });
        const wrapper = await show(READY);

        await click(button('Download agreement'));
        wrapper.unmount();

        expect(signal?.aborted).toBe(true);
    });
});

describe('claim icons', () => {
    it('fills the glyphs of the theme and leaves the others outlined', () => {
        const solid = mount(ClaimIcon, { props: { icon: UserRound } });
        const outline = mount(ClaimIcon, { props: { icon: Trash2 } });

        expect(solid.element.classList.contains('fill-current')).toBe(true);
        expect(outline.element.classList.contains('fill-current')).toBe(false);
        expect(solid.element.getAttribute('aria-hidden')).toBe('true');
    });
});

const INDEX_PROPS = {
    claims: { data: [], total: 0, current_page: 1, per_page: 15 },
    filters: {
        claimStatus: null,
        typeDamage: null,
        insuranceCompany: null,
        dateOfLossFrom: null,
        dateOfLossTo: null,
        createdFrom: null,
        createdTo: null,
        timezone: null,
        search: null,
        trashed: false,
        sort: '-created_at',
        page: 1,
        perPage: 15,
    },
    statusOptions: [{ value: 's-1', label: 'Open' }],
    damageTypeOptions: [{ value: 't-1', label: 'Water' }],
    insuranceCompanyOptions: [{ value: 'i-1', label: 'Acme Mutual' }],
    canCreate: false,
    canView: true,
    canUpdate: false,
    canDelete: false,
    canRestore: false,
    canBulkDelete: false,
    canBulkRestore: false,
    canExport: false,
};

const ONE_CLAIM = {
    data: [{ ...DETAIL.summary, date_of_loss: '2026-03-05' }],
    total: 1,
    current_page: 1,
    per_page: 15,
};

describe('claim list', () => {
    const list = async (props: Record<string, unknown> = {}) => {
        const wrapper = render(ClaimIndex, { ...INDEX_PROPS, ...props });
        await settle();

        return wrapper;
    };

    it('reads its filters from the page, so no permission to file claims is needed', async () => {
        await list();

        expect(requestJson).not.toHaveBeenCalled();
    });

    it('filters by insurance company', async () => {
        await list();
        await click(button(/^filters/i));

        expect(document.body.textContent).toContain('Insurance company');
    });

    it('writes the loss date on the list as the claim page does', async () => {
        const wrapper = await list({ claims: ONE_CLAIM });

        expect(wrapper.text()).toContain('Mar 5, 2026');
    });

    it('is accessible and asks before deleting a claim', async () => {
        const wrapper = await list({ claims: ONE_CLAIM, canDelete: true });
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);

        await key(button('Actions for claim AQ-000123'), 'Enter');
        await click(named('[role="menuitem"]', 'Delete'));
        expect(routerDelete).not.toHaveBeenCalled();
        await click(button('Delete', dialog()));

        expect(routerDelete).toHaveBeenCalledWith('/claims/claim-1', expect.anything());
    }, 20_000);
});

describe('claim dates, phones and edits', () => {
    it('formats the dates and the phone on the review', async () => {
        const data: ClaimFormValues = {
            ...filled(),
            claimant: {
                uuid: '',
                draft: { ...NEW_PERSON, cell_phone: '7135550142' },
                label: 'Maria Lopez',
            },
            date_of_loss: '2026-03-05',
        };
        const wrapper = render(ReviewStep, { form: formApi(data), catalogs: NO_CATALOGS });
        await settle();

        expect(wrapper.text()).toContain('Mar 5, 2026');
        expect(wrapper.text()).toMatch(/\(713\) 555-0142/);
    });

    it('shows the claim number on edit as a read-only field', async () => {
        await editForm();

        expect(field('claim_internal_id').value).toBe('AQ-000123');
        expect(field('claim_internal_id').readOnly).toBe(true);
    });

    it('does not offer a loss date in the future', async () => {
        await editForm();

        expect(field('date_of_loss').max).toBe(new Date().toLocaleDateString('en-CA'));
    });

    it('edits a claim accessibly and saves it to its own address', async () => {
        const wrapper = await editForm();
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);

        await type(field('policy_number'), 'POL-2');
        await submitForm();

        expect(submitted).toHaveBeenCalledWith(
            '/claims/claim-1',
            expect.objectContaining({ policy_number: 'POL-2' }),
            expect.anything(),
        );
    }, 20_000);

    it('does not save an edit that leaves a required field empty', async () => {
        await editForm();
        await type(field('policy_number'), '');
        await submitForm();

        expect(errorSummary()).toBeTruthy();
        expect(submitted).not.toHaveBeenCalled();
    });

    it('files the claim, and opens the step the server refuses', async () => {
        answerCatalogs();
        await wizard();
        await reachReview();

        await click(button(/create claim/i));
        expect(submitted).toHaveBeenCalledWith('/claims', expect.anything(), expect.anything());
        submitted.mock.calls[0]?.[2]?.onError?.({ policy_number: 'Taken.' });
        await settle();

        expect(currentStep()).toContain('Claim details');
    }, 20_000);
});
