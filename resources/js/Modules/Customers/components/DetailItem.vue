<script setup lang="ts">
/** One term of a record's `<dl>`; an empty value is announced as not set. */
import NotSet from '@/Components/NotSet.vue';

const { label, value = undefined } = defineProps<{ label: string; value?: string | null }>();

defineSlots<{ default(): unknown }>();
</script>

<template>
    <div class="min-w-0">
        <dt
            class="text-surface-600 dark:text-surface-300 text-xs font-medium tracking-wide uppercase"
        >
            {{ label }}
        </dt>
        <dd class="text-surface-900 dark:text-surface-0 mt-0.5 text-sm wrap-break-word">
            <slot>
                <template v-if="value">{{ value }}</template>
                <NotSet v-else />
            </slot>
        </dd>
    </div>
</template>
