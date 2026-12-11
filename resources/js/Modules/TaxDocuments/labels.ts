/**
 * What the screens call each case of the server's enums. Keyed by the generated
 * type, so a case added on the server fails the type check until it is named.
 */
import type { TagVariant } from '@/Components/ui/tag';

type PayeeKind = Modules.TaxDocuments.Enums.PayeeKind;
type TaxClassification = Modules.TaxDocuments.Enums.TaxClassification;
type TinType = Modules.TaxDocuments.Enums.TinType;
type W9Status = Modules.TaxDocuments.Enums.W9Status;

export const PAYEE_KIND_LABELS: Record<PayeeKind, string> = {
    company: 'Company',
    individual: 'Individual',
    vendor: 'Vendor',
};

export const TAX_CLASSIFICATION_LABELS: Record<TaxClassification, string> = {
    individual: 'Individual / sole proprietor or single-member LLC',
    c_corporation: 'C corporation',
    s_corporation: 'S corporation',
    partnership: 'Partnership',
    trust_estate: 'Trust / estate',
    llc: 'Limited liability company',
    other: 'Other',
};

export const TIN_TYPE_LABELS: Record<TinType, string> = {
    ssn: 'Social security number (SSN)',
    ein: 'Employer identification number (EIN)',
};

export const STATUS_LABELS: Record<W9Status, string> = {
    draft: 'Draft',
    signed: 'Signed',
    superseded: 'Superseded',
    rejected: 'Rejected',
};

export const STATUS_VARIANTS: Record<W9Status, TagVariant> = {
    draft: 'warning',
    signed: 'success',
    superseded: 'outline',
    rejected: 'destructive',
};

/** The C, S or P of an LLC taxed as a corporation or a partnership. */
export const LLC_CLASSIFICATIONS = [
    { value: 'C', label: 'C corporation' },
    { value: 'S', label: 'S corporation' },
    { value: 'P', label: 'Partnership' },
] as const;

export const enumOptions = <T extends string>(
    labels: Record<T, string>,
): { value: T; label: string }[] =>
    Object.entries<string>(labels).map(([value, label]) => ({ value: value as T, label }));
