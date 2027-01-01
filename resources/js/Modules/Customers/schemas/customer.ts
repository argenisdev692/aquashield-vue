/**
 * Client contract of the customer form. Mirrors
 * `Modules\Customers\Support\CustomerValidation`, which stays authoritative.
 * A new customer also needs a cell phone; an update may leave it blank.
 */
import { z } from 'zod';
import { personNameSchema } from '@/lib/names';
import { phoneField } from '@/lib/phone';

const bounded = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

export const customerSchema = z.object({
    first_name: personNameSchema('first name'),
    last_name: personNameSchema('last name'),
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

export const newCustomerSchema = customerSchema.extend({
    cell_phone: phoneField().min(1, 'Enter a cell phone number.'),
});

/** What the property picker asks for; the full file is edited on the customer's own page. */
export const quickCustomerSchema = newCustomerSchema.pick({
    first_name: true,
    last_name: true,
    email: true,
    cell_phone: true,
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
export type QuickCustomerValues = z.infer<typeof quickCustomerSchema>;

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
