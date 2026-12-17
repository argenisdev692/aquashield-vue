/**
 * The "Created" range of both lists means calendar days where the viewer is,
 * which is how the tables print that column. Without a zone the server reads
 * the two dates as UTC days.
 */
import type { TableFilters } from '@/lib/table';

export const VIEWER_TIME_ZONE = new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Sends the zone with the range, and drops it once both dates are cleared. */
export function withViewerZone(patch: TableFilters): TableFilters {
    if (!('created_from' in patch) && !('created_to' in patch)) {
        return patch;
    }

    const ranged = Boolean(patch.created_from) || Boolean(patch.created_to);

    return { ...patch, timezone: ranged ? VIEWER_TIME_ZONE : null };
}
