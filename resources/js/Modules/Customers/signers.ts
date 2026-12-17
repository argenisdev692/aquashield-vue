/**
 * Who can sign for a property: at most one of each role, three in all. The
 * server enforces it (`LinkCustomerToPropertyAction`); the screens only draw
 * the three places and say what a change will do.
 */
export type PropertyRole = Modules.Customers.Enums.PropertyRole;
export type Signer = Modules.Customers.Data.PropertyCustomerData;

/** A customer as the picker names it: `value` is the uuid. */
export type CustomerOption = Shared.Application.DTOs.SelectOptionData;

export const isCustomerOption = (value: unknown): value is CustomerOption =>
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    typeof value.value === 'string' &&
    'label' in value &&
    typeof value.label === 'string';

export const SIGNER_ROLES = [
    'owner',
    'co-owner',
    'additional-signer',
] as const satisfies readonly PropertyRole[];

/* A role the server adds and this list forgets fails the type check. */
type AssertNever<T extends never> = T;
export type RolesAreComplete = AssertNever<Exclude<PropertyRole, (typeof SIGNER_ROLES)[number]>>;

export const ROLE_LABELS: Record<PropertyRole, string> = {
    owner: 'Owner',
    'co-owner': 'Co-owner',
    'additional-signer': 'Additional signer',
};

/** "2 of 3 places free", never below zero for an imported record with more people. */
export function placesLeft(taken: number): string {
    const free = Math.max(0, SIGNER_ROLES.length - taken);

    return `${free} of ${SIGNER_ROLES.length} places free`;
}

/**
 * One place per role. An imported record may hold two people in one role; both
 * are listed, so nobody is hidden.
 */
export const signersByRole = (signers: readonly Signer[]) =>
    SIGNER_ROLES.map((role) => {
        const holders: Signer[] = [];

        for (const signer of signers) {
            if (signer.role === role) {
                holders.push(signer);
            }
        }

        return { role, holders };
    });

/**
 * Where the current owner goes when somebody else becomes the owner: the place
 * the new owner leaves, or else the first free one. `null` means the three
 * places are taken by other people. Mirrors the server's hand-over.
 */
export function placeForPreviousOwner(
    signers: readonly Signer[],
    newOwnerUuid: string | null,
): PropertyRole | null {
    const moving = signers.find((signer) => signer.customer_uuid === newOwnerUuid);
    const leaving = SIGNER_ROLES.find((role) => role === moving?.role);

    if (leaving !== undefined && leaving !== 'owner') {
        return leaving;
    }

    return (
        SIGNER_ROLES.find(
            (role) => role !== 'owner' && !signers.some((signer) => signer.role === role),
        ) ?? null
    );
}
