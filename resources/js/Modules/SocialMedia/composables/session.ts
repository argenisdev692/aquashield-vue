/**
 * `sessionStorage` for the in-flight job identifiers. Private mode can refuse
 * it; the in-memory state still works. Logout clears every `social-media:` key.
 */
export const readSession = (key: string): string | null => {
    try {
        return window.sessionStorage.getItem(key) || null;
    } catch {
        return null;
    }
};

export const writeSession = (key: string, value: string | null): void => {
    try {
        if (value === null) {
            window.sessionStorage.removeItem(key);
        } else {
            window.sessionStorage.setItem(key, value);
        }
    } catch {
        // Storage is unavailable.
    }
};
