/**
 * The timeline entry form. Kept apart from `lead.ts` so the lead file does not
 * download the phone metadata that only the lead form needs.
 */
import { z } from 'zod';

export const logActivitySchema = z
    .object({
        type: z.enum(['call', 'email', 'sms', 'note', 'meeting']),
        outcome: z.string().max(255),
        notes: z.string().max(5000),
    })
    .refine((value) => value.outcome.trim() !== '' || value.notes.trim() !== '', {
        message: 'Add an outcome or a note',
        path: ['notes'],
    });

export type LogActivityValues = z.infer<typeof logActivitySchema>;
