<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { ListboxContent } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <ListboxContent
        data-slot="command-list"
        :class="
            cn(
                'no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none',
                className,
            )
        "
    >
        <slot />
    </ListboxContent>
</template>
