/**
 * The palette's command list: the same destinations the rail reads, plus the
 * dashboard section jumps, theme and sign out.
 */
import { computed, type ComputedRef } from 'vue';
import { router, usePage } from '@inertiajs/vue3';
import { LogOut, Moon, Sun } from '@lucide/vue';
import { useLogout } from '@/lib/auth';
import type { Command } from '@/lib/commands';
import {
    DASHBOARD_PATH,
    DASHBOARD_SECTIONS,
    jumpToSection,
    sectionId,
    SETTINGS_NAV,
    visiblePrimaryNav,
} from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export function useAppCommands(currentPath: ComputedRef<string>): ComputedRef<Command[]> {
    const page = usePage<{ canManageStaff?: boolean; canManageAccess?: boolean }>();
    const { isDark, toggleTheme } = useTheme();
    const logout = useLogout();

    return computed(() => {
        const destinations: Command[] = [
            ...visiblePrimaryNav(page.props.authPermissions ?? [], {
                manageStaff: page.props.canManageStaff === true,
                manageAccess: page.props.canManageAccess === true,
            }),
            SETTINGS_NAV,
        ].map((item) => ({
            id: `nav-${item.href.slice(1)}`,
            group: 'Go to',
            label: item.label,
            icon: item.icon,
            keywords: item.keywords,
            run: () => router.visit(item.href),
        }));

        const sections: Command[] =
            currentPath.value === DASHBOARD_PATH
                ? DASHBOARD_SECTIONS.map((item) => ({
                      id: `jump-${sectionId(item.href)}`,
                      group: 'On this page',
                      label: item.label,
                      icon: item.icon,
                      keywords: item.keywords,
                      run: () => jumpToSection(sectionId(item.href)),
                  }))
                : [];

        return [
            ...destinations,
            ...sections,
            {
                id: 'toggle-theme',
                group: 'Preferences',
                label: isDark.value ? 'Switch to light mode' : 'Switch to dark mode',
                icon: isDark.value ? Sun : Moon,
                keywords: 'theme appearance colour color dark light',
                run: toggleTheme,
            },
            {
                id: 'sign-out',
                group: 'Session',
                label: 'Sign out',
                icon: LogOut,
                keywords: 'logout leave',
                run: logout,
            },
        ];
    });
}
