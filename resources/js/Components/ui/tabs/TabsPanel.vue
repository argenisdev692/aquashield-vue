<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { TabsContent } from 'reka-ui';
import { cn } from '@/lib/utils';

const {
    value,
    padded = true,
    keepMounted = false,
    class: className = undefined,
} = defineProps<{
    value: string;
    /** Turn off when the panel sits inside a shell that already pads. */
    padded?: boolean;
    /** Keep the inactive panel in the DOM so form drafts survive a tab switch. */
    keepMounted?: boolean;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <TabsContent
        data-slot="tabs-panel"
        :value="value"
        :force-mount="keepMounted || undefined"
        :class="
            cn(
                'focus-visible:outline-aq-focus flex flex-col bg-transparent outline-none focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none data-[state=inactive]:hidden',
                padded ? 'px-[1.125rem] pt-[0.875rem] pb-[1.125rem]' : 'p-0',
                className,
            )
        "
    >
        <slot />
    </TabsContent>
</template>
