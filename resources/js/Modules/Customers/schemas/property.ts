/**
 * Client contract of the property form. Mirrors
 * `Modules\Customers\Support\PropertyValidation`, which stays authoritative.
 */
import { z } from 'zod';
import { SIGNER_ROLES } from '../signers';

const bounded = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

const COUNTRY_MESSAGE = 'Use the two-letter country code, for example US.';

export const propertySchema = z.object({
    address: bounded(255).min(1, 'Enter the street address.'),
    address_2: bounded(255),
    city: bounded(120),
    state: bounded(60),
    zip_code: bounded(20).regex(
        /^([A-Za-z0-9][A-Za-z0-9 -]*)?$/,
        'Use letters, numbers, spaces and hyphens only.',
    ),
    country: z
        .string()
        .trim()
        .regex(/^[A-Za-z]{2}$/, COUNTRY_MESSAGE),
    latitude: z.string(),
    longitude: z.string(),
    /** Only sent when the property is created; afterwards signers have their own endpoints. */
    customers: z.array(z.object({ customer_uuid: z.string(), role: z.enum(SIGNER_ROLES) })),
});

export const newPropertySchema = propertySchema.refine(
    (values) => values.customers.some((signer) => signer.role === 'owner'),
    { path: ['customers'], message: 'Choose the owner of this property.' },
);

export type PropertyFormValues = z.infer<typeof propertySchema>;

export const propertyFormValues = (
    property?: Modules.Customers.Data.PropertyData,
    ownerUuid?: string,
): PropertyFormValues => ({
    address: property?.address ?? '',
    address_2: property?.address2 ?? '',
    city: property?.city ?? '',
    state: property?.state ?? '',
    zip_code: property?.zip_code ?? '',
    country: property?.country ?? 'US',
    latitude: property?.latitude ?? '',
    longitude: property?.longitude ?? '',
    customers: ownerUuid === undefined ? [] : [{ customer_uuid: ownerUuid, role: 'owner' }],
});

/** The server stores seven decimals and refuses more. */
export const coordinateText = (value: number | null): string =>
    value === null || !Number.isFinite(value) ? '' : value.toFixed(7);
