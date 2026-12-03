import { describe, expect, it } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';
import {
    dashboardUrl,
    mergeScopeFilters,
    useDashboardScope,
    type ScopeVisitOptions,
} from './useDashboardScope';

const setup = () => {
    const url = shallowRef('/dashboard');
    const visits: { url: string; options: ScopeVisitOptions }[] = [];
    const scope = effectScope().run(() =>
        useDashboardScope({
            url,
            range: 'last_30_days',
            visit: (target, options) => visits.push({ url: target, options }),
        }),
    )!;

    return { url, visits, scope };
};

describe('mergeScopeFilters', () => {
    it('merges a patch and deletes blank values', () => {
        expect(mergeScopeFilters({ region: 'dallas', source: 'meta' }, { region: null })).toEqual({
            source: 'meta',
        });
    });
});

describe('dashboardUrl', () => {
    it('omits the default range and serialises filters', () => {
        expect(dashboardUrl('last_30_days', { region: 'dallas' })).toBe(
            '/dashboard?filter%5Bregion%5D=dallas',
        );
        expect(dashboardUrl('last_90_days', {})).toBe('/dashboard?range=last_90_days');
    });
});

describe('useDashboardScope', () => {
    it('composes a filter and a period change while the first visit is in flight', () => {
        const { scope, visits } = setup();

        scope.commit('last_30_days', { region: 'dallas' });
        scope.commit('last_90_days', {});

        expect(visits).toHaveLength(2);

        const second = new URL(visits[1]!.url, 'https://example.test').searchParams;

        expect(second.get('range')).toBe('last_90_days');
        expect(second.get('filter[region]')).toBe('dallas');
    });

    it('keeps the pending scope until every visit settles', () => {
        const { scope, visits } = setup();

        scope.commit('last_30_days', { region: 'dallas' });
        scope.commit('last_30_days', { source: 'meta' });
        // A cancelled visit also reports `finish`; it must count once.
        visits[0]!.options.onCancel();
        visits[0]!.options.onFinish();

        expect(scope.pending.value).toBe(true);
        expect(scope.filters.value.region).toBe('dallas');

        visits[1]!.options.onFinish();

        expect(scope.pending.value).toBe(false);
        expect(scope.filters.value.region).toBeUndefined();
    });

    it('follows a back or forward navigation', async () => {
        const { scope, url } = setup();

        url.value = '/dashboard?filter%5Bsource%5D=meta';
        await nextTick();

        expect(scope.filters.value.source).toBe('meta');
    });
});
