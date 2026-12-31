<script setup lang="ts">
/**
 * Nudge for a user without a passkey. Both dashboard screens mount it while the
 * server says it is due; dismissing it hides it. A prompt, not a gate: forcing
 * passkey creation before access is what the FIDO guidance rejects.
 */
import { useId } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ScanFace, X } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { usePasskeyPrompt } from '@/Modules/Auth/composables/usePasskeyPrompt';

const { visible, pending, error, dismiss } = usePasskeyPrompt();
const titleId = useId();
</script>

<template>
    <aside
        v-if="visible"
        :aria-labelledby="titleId"
        class="border-aq-content-line flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-transparent px-3 py-2"
    >
        <span
            class="bg-aq-accent/10 text-aq-accent-text grid size-7 shrink-0 place-items-center rounded-md"
        >
            <ScanFace class="size-4" aria-hidden="true" />
        </span>

        <div class="min-w-0 flex-1">
            <p :id="titleId" class="text-surface-600 dark:text-surface-300 text-xs leading-relaxed">
                <span class="text-surface-900 dark:text-surface-0 font-semibold">
                    Sign in without a password.
                </span>
                A passkey is phishing-resistant and never leaves your device.
            </p>
            <p
                v-if="error !== null"
                role="alert"
                class="text-aq-danger-strong mt-1 text-xs font-medium"
            >
                {{ error }}
            </p>
        </div>

        <div class="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
            <Button
                as-child
                variant="ghost"
                size="xs"
                class="text-aq-accent-text hover:bg-aq-accent/10 dark:text-aq-accent gap-1.5 transition-colors duration-150"
            >
                <Link href="/settings/profile#security">
                    <ScanFace class="size-3.5" aria-hidden="true" />
                    Add a passkey
                </Link>
            </Button>
            <Button
                variant="ghost"
                size="icon-xs"
                :disabled="pending"
                aria-label="Dismiss passkey suggestion"
                @click="dismiss"
            >
                <X class="size-3.5" aria-hidden="true" />
            </Button>
        </div>
    </aside>
</template>
