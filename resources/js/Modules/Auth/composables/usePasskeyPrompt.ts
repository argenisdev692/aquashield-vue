/**
 * Client side of the enrolment nudge.
 *
 * The server decides whether the prompt is due (`passkeyPrompt`); this only
 * performs the dismissal. A failed write leaves the banner in place on purpose:
 * silently hiding it would tell the user the decision was recorded when it was
 * not.
 */
import { readonly, shallowRef } from 'vue';
import { requestJson } from '@/lib/http';

export function usePasskeyPrompt() {
    const visible = shallowRef(true);
    const pending = shallowRef(false);
    const error = shallowRef<string | null>(null);

    const dismiss = async (): Promise<void> => {
        if (pending.value) {
            return;
        }

        pending.value = true;
        error.value = null;

        try {
            await requestJson('/settings/passkey-prompt/dismiss', { method: 'POST' });
            visible.value = false;
        } catch {
            error.value = 'The prompt could not be dismissed. Try again.';
        } finally {
            pending.value = false;
        }
    };

    return {
        visible: readonly(visible),
        pending: readonly(pending),
        error: readonly(error),
        dismiss,
    };
}
