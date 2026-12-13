/** Client contract of the customer form. `CustomerRequest` stays authoritative. */
import { z } from 'zod';
import { phoneField } from '@/lib/phone';

const bounded = (max: number) => z.string().trim().max(max, `${max} characters maximum`);

export const customerSchema = z
    .object({
        first_name: bounded(100).min(1, 'Enter the first name.'),
        last_name: bounded(100),
        email: z.union([z.literal(''), z.email('Enter a valid email address.').max(255)]),
        cell_phone: phoneField(),
        home_phone: phoneField(),
        occupation: bounded(100),
    })
    .superRefine((values, context) => {
        if (values.email === '' && values.cell_phone === '' && values.home_phone === '') {
            context.addIssue({
                code: 'custom',
                path: ['email'],
                message: 'Add an email or a phone number.',
            });
        }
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
