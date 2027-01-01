// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

const { page } = vi.hoisted(() => ({
    page: { component: 'Dashboard', props: { authPermissions: [] as string[] } },
}));

vi.mock('@inertiajs/vue3', () => ({
    router: { visit: () => undefined },
    usePage: () => page,
}));

import { useAppCommands } from './useAppCommands';

const sectionJumps = (component: string): string[] => {
    page.component = component;

    const { result, unmount } = renderComposable(() => useAppCommands(() => undefined));
    const ids = result.value.filter((command) => command.id.startsWith('jump-')).map((c) => c.id);
    unmount();

    return ids;
};

describe('useAppCommands', () => {
    it('offers section jumps on the operations dashboard only', () => {
        expect(sectionJumps('Dashboard')).toEqual(['jump-kpis', 'jump-pipeline']);
        // Same URL, different screen: the generic home has no sections.
        expect(sectionJumps('Dashboard/Home')).toEqual([]);
    });

    it('asks before signing out instead of ending the session', () => {
        const askSignOut = vi.fn<() => void>();
        const { result, unmount } = renderComposable(() => useAppCommands(askSignOut));

        result.value.find((command) => command.id === 'sign-out')?.run();
        unmount();

        expect(askSignOut).toHaveBeenCalledTimes(1);
    });
});
