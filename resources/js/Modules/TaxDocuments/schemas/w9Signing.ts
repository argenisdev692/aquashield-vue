import { z } from 'zod';

/** Mirrors `SignW9Request`: the drawn signature and the accepted wording. */
export const signW9Schema = z.object({
    signature_image: z.string().min(1, 'Draw your signature'),
    certification: z.boolean().refine((accepted) => accepted, {
        error: 'Accept the certification to sign',
    }),
    /** Which wording was read; echoed back from the server. */
    certification_sha256: z.string(),
});

export type SignW9Form = z.infer<typeof signW9Schema>;

export const SCAN_MAX_MB = 10;

const scanFile = z
    .instanceof(File, { error: 'Choose the scanned PDF' })
    .refine((file) => file.name.toLowerCase().endsWith('.pdf'), { error: 'Choose a PDF file' })
    .refine((file) => file.size <= SCAN_MAX_MB * 1024 * 1024, {
        error: `The file must be ${SCAN_MAX_MB} MB or smaller`,
    });

/** Mirrors `UploadSignedW9Request`. */
export const scanW9Schema = z.object({
    file: z.array(scanFile).min(1, 'Choose the scanned PDF').max(1, 'Choose a single file'),
    signed_by_name: z.string().trim().min(1, 'Enter who signed').max(255, '255 characters maximum'),
    signed_on: z.string().min(1, 'Choose the date it was signed'),
});

export type ScanW9Form = z.infer<typeof scanW9Schema>;
