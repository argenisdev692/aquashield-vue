// @vitest-environment jsdom
import { PiniaColada, useQueryCache } from '@pinia/colada';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { renderComposable } from '@/test/composable';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';
import { useLeadAppointmentInvalidator } from './useLeadAppointmentInvalidator';

describe('useLeadAppointmentInvalidator', () => {
    it('marks every lead-appointment query stale and leaves the rest alone', () => {
        const owned = [LEAD_APPOINTMENT_KEY, 'leads-panel', 'page=1'];
        const other = ['saved-views', 'leads'];

        const { result, unmount } = renderComposable(
            () => ({ cache: useQueryCache(), invalidate: useLeadAppointmentInvalidator() }),
            [createPinia(), PiniaColada],
        );

        result.cache.setQueryData(owned, { rows: [], total: 0 });
        result.cache.setQueryData(other, []);
        result.invalidate();

        // `when === 0` is how Colada records an invalidated entry.
        expect(result.cache.getEntries({ key: owned })[0]?.when).toBe(0);
        expect(result.cache.getEntries({ key: other })[0]?.when).not.toBe(0);

        unmount();
    });
});
