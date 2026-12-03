// @vitest-environment jsdom
import { PiniaColada, useQueryCache } from '@pinia/colada';
import { createPinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

const { clearHistory, post } = vi.hoisted(() => ({
    clearHistory: vi.fn<() => void>(),
    post: vi.fn<(endpoint: string) => void>(),
}));

vi.mock('@inertiajs/vue3', () => ({
    router: { clearHistory, post },
}));

import { useLogout } from './auth';

const render = () =>
    renderComposable(
        () => ({ logout: useLogout(), queryCache: useQueryCache() }),
        [createPinia(), PiniaColada],
    ).result;

describe('useLogout', () => {
    it('clears cached server state and Inertia history before signing out', () => {
        const { logout, queryCache } = render();
        queryCache.setQueryData(['saved-views', 'users'], [{ name: 'private' }]);

        logout();

        expect(queryCache.getEntries()).toHaveLength(0);
        expect(clearHistory).toHaveBeenCalledTimes(1);
        expect(post).toHaveBeenCalledWith('/logout');
        expect(clearHistory.mock.invocationCallOrder[0]).toBeLessThan(
            post.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY,
        );
    });

    it('drops the SocialMedia wizard session state', () => {
        window.sessionStorage.setItem('social-media:generation-uuid', 'uuid');
        window.sessionStorage.setItem('social-media:generation-idea', '{}');
        window.sessionStorage.setItem('unrelated', 'keep');

        render().logout();

        expect(window.sessionStorage.getItem('social-media:generation-uuid')).toBeNull();
        expect(window.sessionStorage.getItem('social-media:generation-idea')).toBeNull();
        expect(window.sessionStorage.getItem('unrelated')).toBe('keep');
    });
});
