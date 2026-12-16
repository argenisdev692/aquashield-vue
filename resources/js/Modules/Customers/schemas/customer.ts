/**
 * Client contract of the customer form. Mirrors
 * `Modules\Customers\Support\CustomerValidation`, which stays authoritative.
 */
import { z } from 'zod';
import { phoneField } from '@/lib/phone';

const bounded = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

export const customerSchema = z.object({
    first_name: bounded(120).min(1, 'Enter the first name.'),
    last_name: bounded(120),
    email: z
        .string()
        .trim()
        .min(1, 'Enter an email address.')
        .max(255, '255 characters maximum')
        .pipe(z.email('Enter a valid email address.')),
    cell_phone: phoneField(),
    home_phone: phoneField(),
    occupation: bounded(120),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;

export const customerFormValues = (
    customer?: Modules.Customers.Data.CustomerData,
): CustomerFormValues => ({
    first_name: customer?.first_name ?? '',
    last_name: customer?.last_name ?? '',
    email: customer?.email ?? '',
    cell_phone: customer?.cell_phone ?? '',
    home_phone: customer?.home_phone ?? '',
    occupation: customer?.occupation ?? '',
});
