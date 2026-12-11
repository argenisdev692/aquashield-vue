import { z } from 'zod';

/** Mirrors `StoreTaxPayeeRequest` and `UpdateTaxPayeeRequest`; the server stays authoritative. */
const fields = z.object({
    kind: z.enum(['company', 'individual', 'vendor'], { error: 'Choose what the payee is' }),
    display_name: z.string().trim().max(255, '255 characters maximum'),
});

export type PayeeForm = z.infer<typeof fields>;

/**
 * A new company is named from its own record, so only the other kinds type a
 * name. A rename always needs one.
 */
export function payeeSchema({ renaming }: { renaming: boolean }) {
    return fields.superRefine((values, context) => {
        if ((renaming || values.kind !== 'company') && values.display_name === '') {
            context.addIssue({ code: 'custom', path: ['display_name'], message: 'Enter the name' });
        }
    });
}
