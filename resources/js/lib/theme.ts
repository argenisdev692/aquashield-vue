/**
 * The one colour-mode store for the app.
 * Reads/writes `app:theme` in localStorage and toggles `.dark` on <html>.
 */
import { computed, readonly, shallowRef, type ComputedRef, type Ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';

const STORAGE_KEY = 'app:theme';
const NAV_COLLAPSED_STORAGE_KEY = 'aq:nav:collapsed';
const NAV_SECTIONS_STORAGE_KEY = 'aq:nav:sections';

/*
 * Storage is a convenience, never a requirement. Safari private mode, ITP,
 * embedded webviews and a full quota can all throw on read or write; an
 * uncaught throw at module scope would prevent the app from booting at all.
 */
const readStorage = (key: string): string | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
};

const writeStorage = (key: string, value: string): void => {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.localStorage.setItem(key, value);
    } catch {
        // Persistence is optional; the in-memory store still works this session.
    }
};

type ThemeMode = 'light' | 'dark';

const isThemeMode = (value: string | null): value is ThemeMode =>
    value === 'light' || value === 'dark';

/**
 * Light is the default: no stored preference means light, matching the
 * first-paint script in `resources/views/app.blade.php`.
 */
const getInitialMode = (): ThemeMode => {
    const stored = readStorage(STORAGE_KEY);

    return isThemeMode(stored) ? stored : 'light';
};

const mode = shallowRef<ThemeMode>(getInitialMode());

const applyTheme = (next: ThemeMode): void => {
    const root = document.documentElement;

    root.classList.toggle('dark', next === 'dark');
    root.style.colorScheme = next;

    /*
     * Only write when the persisted value actually differs: an unconditional
     * write would clobber a newer choice made in another tab.
     */
    if (readStorage(STORAGE_KEY) !== next) {
        writeStorage(STORAGE_KEY, next);
    }

    const token = next === 'dark' ? '--color-aq-void' : '--p-surface-50';
    const chrome = getComputedStyle(root).getPropertyValue(token).trim();

    if (chrome !== '') {
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chrome);
    }
};

/** Collapsible navigation sections: explicit open/closed choices per label. */
export type SectionOverrides = Readonly<Record<string, boolean>>;

const readSectionOverrides = (): SectionOverrides => {
    try {
        const stored = readStorage(NAV_SECTIONS_STORAGE_KEY);

        if (stored === null) {
            return {};
        }

        const parsed: unknown = JSON.parse(stored);

        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return {};
        }

        const overrides: Record<string, boolean> = {};

        for (const [label, value] of Object.entries(parsed)) {
            if (typeof value === 'boolean') {
                overrides[label] = value;
            }
        }

        return overrides;
    } catch {
        // A corrupt value must not blank the rail.
        return {};
    }
};

const collapsed = shallowRef(readStorage(NAV_COLLAPSED_STORAGE_KEY) === 'true');
const sectionOverrides = shallowRef<SectionOverrides>(readSectionOverrides());

/*
 * One cross-tab listener for the app, registered once and kept for its whole
 * life. Storage events do not fire in the tab that wrote the value, so this
 * cannot loop with the writers.
 */
if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
            if (isThemeMode(event.newValue) && event.newValue !== mode.value) {
                mode.value = event.newValue;
                applyTheme(event.newValue);
            }

            return;
        }

        if (event.key === NAV_COLLAPSED_STORAGE_KEY) {
            collapsed.value = event.newValue === 'true';
        }
    });
}

const toggleTheme = (): void => {
    mode.value = mode.value === 'dark' ? 'light' : 'dark';
    applyTheme(mode.value);
};

export interface ThemeState {
    isDark: ComputedRef<boolean>;
    toggleTheme: () => void;
}

/**
 * Every consumer (layout, toggle, command palette) reads the same module-level
 * ref, so they can never disagree after one toggle.
 */
export const useTheme = (): ThemeState => {
    // The first-paint script already applied the class; this syncs the meta tag
    // and persists the resolved mode.
    applyTheme(mode.value);

    return { isDark: computed(() => mode.value === 'dark'), toggleTheme };
};

export interface SidebarState {
    collapsed: Readonly<Ref<boolean>>;
    setCollapsed: (value: boolean) => void;
    toggleCollapsed: () => void;
    /** Whether the viewport is at the desktop breakpoint (the rail renders). */
    isDesktop: Readonly<Ref<boolean>>;
}

/*
 * Every page renders its own layout, so the rail can be rebuilt on a visit. The
 * offset is held here and handed back to the new scroller.
 */
let railScrollTop = 0;

export const railScroll = {
    save: (node: HTMLElement): void => {
        railScrollTop = node.scrollTop;
    },
    restore: (node: HTMLElement): void => {
        node.scrollTop = railScrollTop;
    },
};

const setCollapsed = (value: boolean): void => {
    collapsed.value = value;
    writeStorage(NAV_COLLAPSED_STORAGE_KEY, String(value));
};

/**
 * Sidebar chrome state — the collapsed rail flag, persisted under
 * `aq:nav:collapsed`. `lib/theme.ts` is the single home for it.
 */
export const useSidebar = (): SidebarState => ({
    collapsed: readonly(collapsed),
    setCollapsed,
    toggleCollapsed: () => setCollapsed(!collapsed.value),
    isDesktop: useMediaQuery('(min-width: 64rem)'),
});

/** Records the user's choice; the active-route default applies when absent. */
const setSectionOpen = (label: string, open: boolean): void => {
    if (sectionOverrides.value[label] === open) {
        return;
    }

    sectionOverrides.value = { ...sectionOverrides.value, [label]: open };
    writeStorage(NAV_SECTIONS_STORAGE_KEY, JSON.stringify(sectionOverrides.value));
};

export interface SidebarSectionsState {
    /** Explicit open/closed choices; a missing label uses the route default. */
    sectionOverrides: Readonly<Ref<SectionOverrides>>;
    setSectionOpen: (label: string, open: boolean) => void;
}

/** Shared between the desktop rail and the mobile drawer, which both mount. */
export const useSidebarSections = (): SidebarSectionsState => ({
    sectionOverrides: computed(() => sectionOverrides.value),
    setSectionOpen,
});
