/**
 * The on-page "pause animations" choice (WCAG 2.2.2): ambient loops last longer
 * than five seconds, and the OS reduced-motion setting is not a control on the
 * page. `.aq-still` on `<html>` pauses the CSS loops; the 3D scene reads the ref.
 */
import { readonly, shallowRef } from 'vue';

const STORAGE_KEY = 'app:motion-paused';

const read = (): boolean => {
    try {
        return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
        return false;
    }
};

const paused = shallowRef(typeof window !== 'undefined' && read());

const apply = (): void => {
    if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('aq-still', paused.value);
    }
};

apply();

export function useMotionPause() {
    const toggle = (): void => {
        paused.value = !paused.value;
        apply();

        try {
            window.localStorage.setItem(STORAGE_KEY, paused.value ? '1' : '0');
        } catch {
            // Storage is blocked: the choice lasts as long as the tab.
        }
    };

    return { paused: readonly(paused), toggle };
}
