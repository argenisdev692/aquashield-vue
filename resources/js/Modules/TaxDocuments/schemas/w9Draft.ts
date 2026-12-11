import { z } from 'zod';

type W9Form = Modules.TaxDocuments.Data.W9FormData;
type TinType = Modules.TaxDocuments.Enums.TinType;

/**
 * Mirrors `W9DraftRequest`. Every field is optional until signing; the server
 * checks the rest then, and stays authoritative.
 */
export const NO_CLASSIFICATION = 'none';

const text = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

const digits = (value: string): string => value.replace(/[-\s]/g, '');

const fields = z.object({
    name: text(255),
    business_name: text(255),
    /** One of the classification cases, or `none`: a select cannot hold an empty string. */
    tax_classification: z.string(),
    llc_classification: z.enum(['', 'C', 'S', 'P']),
    other_classification: text(255),
    has_foreign_partners: z.boolean(),
    exempt_payee_code: text(10),
    fatca_code: text(10),
    address: text(255),
    address_2: text(255),
    city: text(255),
    state: z
        .string()
        .trim()
        .regex(/^([A-Za-z]{2})?$/, 'Use the two-letter state code'),
    zip_code: z
        .string()
        .trim()
        .regex(/^(\d{5}(-\d{4})?)?$/, 'Use 12345 or 12345-6789'),
    requester_name_address: text(500),
    account_numbers: text(255),
    tin_type: z.enum(['ssn', 'ein']),
    /** What is typed now. The stored number is never sent to the browser. */
    tin: z
        .string()
        .trim()
        .refine((value) => value === '' || /^\d{9}$/.test(digits(value)), {
            error: 'A taxpayer number has nine digits',
        }),
    backup_withholding: z.boolean(),
});

export type W9DraftForm = z.infer<typeof fields>;

/**
 * `storedTinType` is the type of the number already on file, if any. The server
 * takes the type and the number together, so changing one means typing the other.
 */
export function w9DraftSchema(storedTinType: TinType | null) {
    return fields.superRefine((values, context) => {
        if (storedTinType !== null && values.tin === '' && values.tin_type !== storedTinType) {
            context.addIssue({
                code: 'custom',
                path: ['tin'],
                message: 'Enter the number again to change its type',
            });
        }
    });
}

export function w9DraftForm(form: W9Form): W9DraftForm {
    const classification = form.tax_classification ?? NO_CLASSIFICATION;
    const llc = form.llc_classification;

    return {
        name: form.name ?? '',
        business_name: form.business_name ?? '',
        tax_classification: classification,
        llc_classification: llc === 'C' || llc === 'S' || llc === 'P' ? llc : '',
        other_classification: form.other_classification ?? '',
        has_foreign_partners: form.has_foreign_partners,
        exempt_payee_code: form.exempt_payee_code ?? '',
        fatca_code: form.fatca_code ?? '',
        address: form.address ?? '',
        address_2: form.address_2 ?? '',
        city: form.city ?? '',
        state: form.state ?? '',
        zip_code: form.zip_code ?? '',
        requester_name_address: form.requester_name_address ?? '',
        account_numbers: form.account_numbers ?? '',
        tin_type: form.tin_type ?? 'ein',
        tin: '',
        backup_withholding: form.backup_withholding,
    };
}

/** What goes over the wire. The number and its type travel together or not at all. */
export type W9DraftPayload = Omit<W9DraftForm, 'tin' | 'tin_type'> & {
    tin?: string;
    tin_type?: TinType;
};

export function w9DraftPayload(values: W9DraftForm): W9DraftPayload {
    const { tin, tin_type: tinType, ...rest } = values;
    const typed = digits(tin);

    return {
        ...rest,
        // The server clears the box codes it does not print, but never send a stale one.
        tax_classification:
            rest.tax_classification === NO_CLASSIFICATION ? '' : rest.tax_classification,
        llc_classification: rest.tax_classification === 'llc' ? rest.llc_classification : '',
        other_classification: rest.tax_classification === 'other' ? rest.other_classification : '',
        state: rest.state.toUpperCase(),
        ...(typed === '' ? {} : { tin: typed, tin_type: tinType }),
    };
}
