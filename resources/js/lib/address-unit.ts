/**
 * Which place an apartment or suite number belongs to. Google never returns one,
 * so picking another address has to drop the old unit, or it would travel to the
 * new street.
 */
import type { AddressSelection } from '@/lib/google-maps';

const placeOf = (address: string, zip: string): string | null =>
    address.trim() === '' ? null : `${address.trim()}|${zip.trim().slice(0, 5)}`.toLowerCase();

/**
 * Starts from the saved address, then follows each pick. With no saved address
 * the first pick has nothing to replace, so a unit typed before it is kept.
 *
 * Returns whether a picked suggestion is another place than the last one.
 */
export function createUnitTracker(
    savedAddress: string,
    savedZip: string,
): (selection: Pick<AddressSelection, 'address' | 'zip_code'>) => boolean {
    let current = placeOf(savedAddress, savedZip);

    return (selection) => {
        const picked = placeOf(selection.address, selection.zip_code);
        const moved = current !== null && current !== picked;
        current = picked;

        return moved;
    };
}
