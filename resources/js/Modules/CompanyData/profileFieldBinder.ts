/**
 * The bindings every text field of the company profile shares: value, error,
 * read-only state and the two writes back to the page's single form.
 */
import type { FormErrorMap } from '@/lib/forms';
import type { CompanyProfileForm } from '@/Modules/CompanyData/schemas/companyProfile';

interface ProfilePanelState {
    values: CompanyProfileForm;
    errors: FormErrorMap;
    readOnly: boolean;
}

export const profileFieldBinder =
    (
        state: () => ProfilePanelState,
        change: (patch: Partial<CompanyProfileForm>) => void,
        blur: (field: keyof CompanyProfileForm) => void,
    ) =>
    (field: keyof CompanyProfileForm) => {
        const { values, errors, readOnly } = state();

        return {
            name: field,
            modelValue: values[field],
            error: errors[field],
            disabled: readOnly,
            'onUpdate:modelValue': (value: string) => change({ [field]: value }),
            onBlur: () => blur(field),
        };
    };
