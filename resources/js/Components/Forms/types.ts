export interface SelectOption {
    label: string;
    value: string | number;
    disabled?: boolean;
}

export interface RadioGroupOption {
    label: string;
    value: string | number;
    description?: string;
    disabled?: boolean;
}

/**
 * The subset of a Google Place that maps 1:1 onto the profile address fields.
 *
 * The canonical declaration lives in `lib/google-maps.ts` because the mapping
 * code owns it. This re-export keeps the form-kit public surface stable.
 */
export type { AddressSelection } from '@/lib/google-maps';
