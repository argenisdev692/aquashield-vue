/**
 * Client contract of the property form and of a link. `PropertyRequest` stays
 * authoritative. The country is never sent: a new property is a US one, and an
 * update keeps the stored value.
 */
import { z } from 'zod';

const bounded = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

export const propertySchema = z.object({
    address: bounded(255).min(1, 'Enter the street address.'),
    address_2: bounded(100),
    city: bounded(100).min(1, 'Enter the city.'),
    state: z.string().min(1, 'Choose the state.'),
    zip_code: z
        .string()
        .trim()
        .regex(/^\d{5}(-\d{4})?$/, 'Enter a 5-digit ZIP or ZIP+4.'),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
    /** Only sent when the property is registered for a customer. */
    role: z.string(),
});

export type PropertyFormValues = z.infer<typeof propertySchema>;

export const propertyFormValues = (
    property?: Modules.Customers.Data.PropertyData,
): PropertyFormValues => ({
    address: property?.address ?? '',
    address_2: property?.address2 ?? '',
    city: property?.city ?? '',
    state: property?.state ?? '',
    zip_code: property?.zip_code ?? '',
    latitude: property?.latitude ?? null,
    longitude: property?.longitude ?? null,
    role: 'owner',
});

export const linkSchema = z.object({
    target: z.string().min(1, 'Choose one from the list.'),
    role: z.string().min(1, 'Choose the role.'),
});

export type LinkValues = z.infer<typeof linkSchema>;
