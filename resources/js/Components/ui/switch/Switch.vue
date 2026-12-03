<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { SwitchRoot, SwitchThumb } from 'reka-ui';
import { cn } from '@/lib/utils';

const { size = 'default', class: className = undefined } = defineProps<{
    size?: 'sm' | 'default';
    class?: HTMLAttributes['class'];
}>();
const model = defineModel<boolean>({ default: false });
</script>

<template>
    <SwitchRoot
        v-model="model"
        data-slot="switch"
        :data-size="size"
        :class="
            cn(
                'peer group/switch focus-visible:border-aq-accent focus-visible:ring-aq-accent/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:bg-aq-accent data-unchecked:bg-surface-300 dark:data-unchecked:bg-surface-700 data-disabled:cursor-not-allowed relative inline-flex shrink-0 items-center rounded-full border border-transparent transition-all outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-3 aria-invalid:ring-3 data-disabled:opacity-50 data-[size=default]:h-[18.4px] data-[size=default]:w-[32px] data-[size=sm]:h-[14px] data-[size=sm]:w-[24px]',
                className,
            )
        "
    >
        <SwitchThumb
            data-slot="switch-thumb"
            class="bg-surface-0 dark:data-checked:bg-aq-void dark:data-unchecked:bg-surface-0 pointer-events-none block rounded-full ring-0 transition-transform group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 data-checked:translate-x-[calc(100%-2px)] data-unchecked:translate-x-0"
        />
    </SwitchRoot>
</template>
