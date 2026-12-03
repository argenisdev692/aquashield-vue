/**
 * Flushes the Spatie permission cache.
 *
 * The endpoint answers with a redirect + flash, so this is an Inertia write, not
 * a fetch. It lives here because two screens trigger it.
 */
import { readonly, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { accessControlUrls } from '@/Modules/AccessControl/endpoints';

export function usePermissionCacheReset() {
    const resetting = shallowRef(false);

    const reset = (): void => {
        if (resetting.value) {
            return;
        }

        router.post(
            accessControlUrls.cacheReset,
            {},
            {
                preserveScroll: true,
                onStart: () => {
                    resetting.value = true;
                },
                onFinish: () => {
                    resetting.value = false;
                },
            },
        );
    };

    return { reset, resetting: readonly(resetting) };
}
