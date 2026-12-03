<script setup lang="ts">
/**
 * The form kit's primary button, with a loading state and an optional CTA shine.
 * The two treatments are exclusive: `shine` marks the one primary action.
 */
import type { HTMLAttributes } from 'vue';
import { LoaderCircle } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';

const {
    type = 'button',
    loading = false,
    disabled = false,
    shine = false,
    class: className = undefined,
} = defineProps<{
    type?: 'button' | 'submit' | 'reset';
    loading?: boolean;
    disabled?: boolean;
    shine?: boolean;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <Button
        :type="type"
        :disabled="disabled || loading"
        :aria-busy="loading || undefined"
        :class="
            cn(
                'border-aq-action bg-aq-action text-aq-action-ink hover:bg-aq-action-hover focus-visible:border-aq-accent focus-visible:outline-aq-accent h-11 gap-2 rounded-md border px-3 py-2 focus-visible:ring-0 focus-visible:outline-1 focus-visible:outline-offset-2',
                shine ? 'aq-btn-shine' : 'aq-btn-hover',
                className,
            )
        "
    >
        <span class="relative z-10 inline-flex items-center justify-center gap-2">
            <LoaderCircle
                v-if="loading"
                class="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
            />
            <slot />
        </span>
    </Button>
</template>
