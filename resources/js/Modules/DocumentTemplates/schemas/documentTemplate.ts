import { z } from 'zod';
import type { TemplateKindDefinition, TemplateOwnerField } from '../kinds';

type TemplateData = Modules.DocumentTemplates.Data.DocumentTemplateData;

/**
 * Mirrors `Modules\DocumentTemplates\Support\TemplateValidation`. The server
 * stays authoritative: it checks the file by its content, not its name.
 */
export const TEMPLATE_MAX_FILE_MB = 10;
export const TEMPLATE_EXTENSIONS = ['pdf', 'docx', 'html'] as const;
export const TEMPLATE_FILE_ACCEPT = TEMPLATE_EXTENSIONS.map((extension) => `.${extension}`).join(
    ',',
);

const FILE_ERROR = 'Choose a PDF, DOCX or HTML file';

const extensionOf = (file: File): string => file.name.split('.').pop()?.toLowerCase() ?? '';

const templateFile = z
    .instanceof(File, { error: FILE_ERROR })
    .refine((file) => TEMPLATE_EXTENSIONS.some((extension) => extension === extensionOf(file)), {
        error: FILE_ERROR,
    })
    .refine((file) => file.size <= TEMPLATE_MAX_FILE_MB * 1024 * 1024, {
        error: `The file must be ${TEMPLATE_MAX_FILE_MB} MB or smaller`,
    });

const fields = z.object({
    template_name: z.string().trim().min(1, 'Enter the name').max(255, '255 characters maximum'),
    template_description: z.string().trim().max(255, '255 characters maximum'),
    template_type: z.string().trim().min(1, 'Enter the type').max(100, '100 characters maximum'),
    /** The alliance company or the public adjuster; empty for the company's own. */
    owner_uuid: z.string(),
    /** At most one: the dropzone is single. */
    file: z.array(templateFile).max(1, 'Choose a single file'),
});

export type TemplateForm = z.infer<typeof fields>;

export interface TemplateSchemaRules {
    /** A new template needs its file; an edit keeps the stored one. */
    creating: boolean;
    /** An alliance or adjuster template needs its owner. */
    owned: boolean;
    ownerLabel?: string;
}

export function templateSchema({ creating, owned, ownerLabel = 'owner' }: TemplateSchemaRules) {
    return fields.superRefine((values, context) => {
        if (creating && values.file.length === 0) {
            context.addIssue({ code: 'custom', path: ['file'], message: 'Choose a file' });
        }

        if (owned && values.owner_uuid === '') {
            context.addIssue({
                code: 'custom',
                path: ['owner_uuid'],
                message: `Choose the ${ownerLabel.toLowerCase()}`,
            });
        }
    });
}

/**
 * Form values for a new template, or for the one being edited. An owner that is
 * no longer offered (a deleted alliance company) starts empty: the server would
 * refuse it, so the user must choose another.
 */
export function templateForm(
    kind: TemplateKindDefinition,
    owners: readonly Shared.Application.DTOs.SelectOptionData[],
    template?: TemplateData,
): TemplateForm {
    const current =
        kind.owner?.filterKey === 'alliance_company'
            ? template?.alliance_company
            : template?.public_adjuster;
    const offered = owners.some((owner) => owner.value === current?.value);

    return {
        template_name: template?.template_name ?? '',
        template_description: template?.template_description ?? '',
        template_type: template?.template_type ?? '',
        owner_uuid: offered ? (current?.value ?? '') : '',
        file: [],
    };
}

/** What goes over the wire. `file` is left out when nothing new was chosen. */
export interface TemplatePayload {
    _method?: 'put';
    template_name: string;
    template_description: string;
    template_type: string;
    file?: File;
    alliance_company_uuid?: string;
    public_adjuster_uuid?: string;
}

/**
 * A multipart `PUT` is not parsed by PHP, so an edit posts with `_method`, as
 * the controller documents. The owner goes under the field the server reads.
 */
export function templatePayload(
    ownerField: TemplateOwnerField | null,
    values: TemplateForm,
    editing: boolean,
): TemplatePayload {
    const [file] = values.file;

    return {
        ...(editing ? { _method: 'put' as const } : {}),
        template_name: values.template_name,
        template_description: values.template_description,
        template_type: values.template_type,
        ...(file === undefined ? {} : { file }),
        ...(ownerField === null ? {} : { [ownerField]: values.owner_uuid }),
    };
}
