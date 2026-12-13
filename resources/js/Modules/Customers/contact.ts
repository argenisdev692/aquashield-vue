/**
 * Links that leave the app, built from stored values. Every value is encoded or
 * stripped, so it can never add a parameter or change the scheme.
 */

/** An address may legally hold `?`, which would start a mail header. */
export const mailtoHref = (email: string): string =>
    `mailto:${encodeURIComponent(email).replaceAll('%40', '@')}`;

export const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Coordinates when the property has them, otherwise the written address. */
export function directionsHref(property: {
    full_address: string;
    latitude: number | null;
    longitude: number | null;
}): string {
    const query =
        property.latitude === null || property.longitude === null
            ? property.full_address
            : `${property.latitude},${property.longitude}`;

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const initials = (firstName: string, lastName: string | null): string =>
    [firstName, lastName ?? '']
        .map((part) => part.trim().charAt(0))
        .join('')
        .toUpperCase();
