/**
 * Links that leave the app, built from stored values. Every value is encoded or
 * stripped, so it can never add a parameter or change the scheme.
 */

/** An address may legally hold `?`, which would start a mail header. */
export const mailtoHref = (email: string): string =>
    `mailto:${encodeURIComponent(email).replaceAll('%40', '@')}`;

export const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

type Address = Pick<
    Modules.Customers.Data.PropertyData,
    'address' | 'address2' | 'city' | 'state' | 'zip_code'
>;

const joined = (parts: readonly (string | null)[], separator: string): string =>
    parts.filter(Boolean).join(separator);

/** Street and unit. */
export const streetLine = (property: Address): string =>
    joined([property.address, property.address2], ', ');

/** "Houston, TX 77002", or whatever part of it is on file. */
export const cityLine = (property: Pick<Address, 'city' | 'state' | 'zip_code'>): string =>
    joined([property.city, joined([property.state, property.zip_code], ' ')], ', ');

export const fullAddress = (property: Address): string =>
    joined([streetLine(property), cityLine(property)], ', ');

/** Coordinates when the property has them, otherwise the written address. */
export function directionsHref(
    property: Address & { latitude: string | null; longitude: string | null },
): string {
    const query =
        property.latitude === null || property.longitude === null
            ? fullAddress(property)
            : `${property.latitude},${property.longitude}`;

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const initials = (firstName: string, lastName: string | null): string =>
    [firstName, lastName ?? '']
        .map((part) => part.trim().charAt(0))
        .join('')
        .toUpperCase();
