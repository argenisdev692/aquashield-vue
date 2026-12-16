/**
 * Says why an account form's write failed when no field owns the reason: a
 * rate limit, a server error or a dropped connection. Without it Inertia shows
 * the server's error page in a modal.
 *
 * Spread `handlers` into the visit and render `failure` in a `FormAlert`.
 */
import { readonly, shallowRef } from 'vue';
import { formFailureHandlers } from '@/lib/inertia-errors';

export function useFormFailure() {
    const failure = shallowRef<string | null>(null);

    const clear = (): void => {
        failure.value = null;
    };

    const { onHttpException, onNetworkError } = formFailureHandlers((message) => {
        failure.value = message;
    });

    return {
        failure: readonly(failure),
        clear,
        handlers: {
            onBefore: (): void => clear(),
            /*
             * A successful answer that is not an Inertia page (a sign-in that
             * lands on a server-rendered tool) keeps Inertia's own handling.
             */
            onHttpException: (response: { status: number }): false | undefined =>
                response.status < 400 ? undefined : onHttpException(response),
            onNetworkError,
        },
    };
}
