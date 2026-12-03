<script setup lang="ts">
/**
 * Cookie notice. The server owns the decision: `cookieConsent` is null unless
 * this visitor still owes an answer.
 */
import { computed, shallowRef } from 'vue';
import { useHttp, usePage } from '@inertiajs/vue3';
import { Button } from '@/Components/ui/button';

const page = usePage();
const consent = computed(() => page.props.cookieConsent ?? null);
const settled = shallowRef(false);
const failed = shallowRef(false);
const http = useHttp<Record<string, never>, { consented: boolean }>({});

const fail = (): void => {
    failed.value = true;
};

const accept = (): void => {
    const pending = consent.value;

    if (pending === null || http.processing) {
        return;
    }

    failed.value = false;

    http.post(pending.endpoint, {
        onSuccess: () => {
            settled.value = true;
        },
        onHttpException: fail,
        onNetworkError: fail,
    }).catch(() => {
        // Both handlers already told the user; this only stops the rejection
        // from surfacing as unhandled.
    });
};
</script>

<template>
    <div
        v-if="consent && !settled"
        data-cookie-consent
        class="fixed inset-x-0 bottom-0 z-50 px-4 pb-4 sm:px-6 sm:pb-6"
    >
        <section
            aria-label="Cookie notice"
            class="border-aq-line bg-aq-base/95 mx-auto flex max-w-3xl flex-col gap-3 rounded-xl border p-4 shadow-lg backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
        >
            <div>
                <h2 class="text-aq-ink text-sm font-medium">We use cookies</h2>
                <p class="text-aq-ink-soft mt-1 text-xs">{{ consent.message }}</p>
                <p v-if="failed" role="status" class="text-aq-ink-muted mt-1 text-xs">
                    We could not save your choice. Please try again.
                </p>
            </div>
            <div class="flex shrink-0 justify-end">
                <Button
                    size="sm"
                    :disabled="http.processing"
                    class="bg-aq-accent text-aq-void hover:bg-aq-accent-soft transition-colors duration-150 motion-reduce:transition-none"
                    @click="accept"
                >
                    {{ consent.acceptLabel }}
                </Button>
            </div>
        </section>
    </div>
</template>
