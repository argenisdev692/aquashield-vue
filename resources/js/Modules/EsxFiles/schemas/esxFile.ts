import { z } from 'zod';

type EsxFileData = Modules.EsxFiles.Data.EsxFileData;

/**
 * Mirrors `Modules\EsxFiles\Http\Requests\EsxFileRequest` and `Support\EsxFileName`.
 * The server stays authoritative: it opens the zip and looks for the XACTDOC entry,
 * which a browser cannot do.
 */
export const ESX_MAX_FILE_MB = 100;
export const ESX_FILE_ACCEPT = '.esx';
export const ESX_NAME_MAX_LENGTH = 200;

const FILE_ERROR = 'Choose an .esx file';

/* Path separators and control characters: no file name may carry them. */
// eslint-disable-next-line no-control-regex -- the control range is the point of the rule
const FORBIDDEN_NAME = /[/\\\u0000-\u001F\u007F]/u;

const isEsx = (file: File): boolean => file.name.toLowerCase().endsWith('.esx');

const esxFile = z
    .instanceof(File, { error: FILE_ERROR })
    .refine(isEsx, { error: FILE_ERROR })
    .refine((file) => file.size <= ESX_MAX_FILE_MB * 1024 * 1024, {
        error: `The file must be ${ESX_MAX_FILE_MB} MB or smaller`,
    });

const fields = z.object({
    /** Optional: an upload without a name is named after its file. */
    file_name: z
        .string()
        .trim()
        .max(ESX_NAME_MAX_LENGTH, `${ESX_NAME_MAX_LENGTH} characters maximum`)
        .refine((name) => !FORBIDDEN_NAME.test(name), {
            error: 'The name cannot contain a slash or a control character',
        }),
    /** At most one: the dropzone is single. */
    file: z.array(esxFile).max(1, 'Choose a single file'),
});

export type EsxFileForm = z.infer<typeof fields>;

/** A new file needs its estimate; an edit keeps the stored one. */
export function esxFileSchema({ creating }: { creating: boolean }) {
    return fields.superRefine((values, context) => {
        if (creating && values.file.length === 0) {
            context.addIssue({ code: 'custom', path: ['file'], message: 'Choose a file' });
        }
    });
}

export function esxFileForm(file?: EsxFileData): EsxFileForm {
    return { file_name: file?.file_name ?? '', file: [] };
}

/** What goes over the wire. `file` is left out when nothing new was chosen. */
export interface EsxFilePayload {
    _method?: 'put';
    file_name?: string;
    file?: File;
}

/**
 * A multipart `PUT` is not parsed by PHP, so an edit posts with `_method`. A blank
 * name is left out: the server names a new upload after its file and keeps the
 * name of an edit.
 */
export function esxFilePayload(values: EsxFileForm, editing: boolean): EsxFilePayload {
    const [file] = values.file;

    return {
        ...(editing ? { _method: 'put' as const } : {}),
        ...(values.file_name === '' ? {} : { file_name: values.file_name }),
        ...(file === undefined ? {} : { file }),
    };
}
