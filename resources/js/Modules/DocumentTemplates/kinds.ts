/**
 * What differs between the three template resources. List, form and detail
 * behaviour are shared, because the backend is shared too
 * (`Modules\DocumentTemplates\Enums\TemplateKind`).
 *
 * Slugs, owner fields and filter keys mirror that enum and the filter data
 * class. The server stays authoritative.
 */

type TemplateData = Modules.DocumentTemplates.Data.DocumentTemplateData;

export type TemplateResource =
    'document-templates' | 'document-template-alliances' | 'document-template-adjusters';

/** The write field that names the owner of an alliance or adjuster template. */
export type TemplateOwnerField = 'alliance_company_uuid' | 'public_adjuster_uuid';

/** The same owner as a list filter and as a column of the row. */
export type TemplateOwnerFilter = 'alliance_company' | 'public_adjuster';

export interface TemplateOwnerDefinition {
    field: TemplateOwnerField;
    filterKey: TemplateOwnerFilter;
    label: string;
    placeholder: string;
    hint: string;
}

export interface TemplateKindDefinition {
    resource: TemplateResource;
    title: string;
    singular: string;
    plural: string;
    description: string;
    /** Said before a delete: a template is soft-deleted with its file kept. */
    deleteNote: string;
    /** Null for the company's own template. */
    owner: TemplateOwnerDefinition | null;
}

const DELETE_NOTE =
    'The template is soft-deleted, and its file is kept so it can be restored whole later.';

export const DOCUMENT_TEMPLATES: TemplateKindDefinition = {
    resource: 'document-templates',
    title: 'Document templates',
    singular: 'document template',
    plural: 'document templates',
    description: 'The company agreement and its other contract files. The company holds one.',
    deleteNote: DELETE_NOTE,
    owner: null,
};

export const DOCUMENT_TEMPLATE_ALLIANCES: TemplateKindDefinition = {
    resource: 'document-template-alliances',
    title: 'Alliance templates',
    singular: 'alliance template',
    plural: 'alliance templates',
    description: 'One agreement file for each alliance company.',
    deleteNote: DELETE_NOTE,
    owner: {
        field: 'alliance_company_uuid',
        filterKey: 'alliance_company',
        label: 'Alliance company',
        placeholder: 'Choose an alliance company',
        hint: 'Each alliance company holds one active document.',
    },
};

export const DOCUMENT_TEMPLATE_ADJUSTERS: TemplateKindDefinition = {
    resource: 'document-template-adjusters',
    title: 'Adjuster templates',
    singular: 'adjuster template',
    plural: 'adjuster templates',
    description: 'One agreement file for each public adjuster, who can view and download it.',
    deleteNote: DELETE_NOTE,
    owner: {
        field: 'public_adjuster_uuid',
        filterKey: 'public_adjuster',
        label: 'Public adjuster',
        placeholder: 'Choose a public adjuster',
        hint: 'Each public adjuster holds one active document.',
    },
};

/** The owner a row belongs to, or null for the company's own template. */
export const templateOwner = (
    kind: TemplateKindDefinition,
    template: TemplateData,
): Shared.Application.DTOs.SelectOptionData | null => {
    if (kind.owner === null) {
        return null;
    }

    return kind.owner.filterKey === 'alliance_company'
        ? template.alliance_company
        : template.public_adjuster;
};

/** Only an HTML template has a PDF to print: the other files download as uploaded. */
export const hasPdfPreview = (template: TemplateData): boolean =>
    template.file_extension.toLowerCase() === 'html';
