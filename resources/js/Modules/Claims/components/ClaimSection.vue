<script setup lang="ts">
/** A white card with the icon, title and line that open every block of the wizard. */
import { useId, type Component } from 'vue';
import { Card, CardContent } from '@/Components/ui/card';
import { cn } from '@/lib/utils';
import ClaimIcon from './ClaimIcon.vue';

const {
    icon,
    title,
    description = undefined,
    fill = false,
} = defineProps<{
    icon: Component;
    title: string;
    description?: string;
    /** Take the whole height of a grid row, so neighbours end on one line. */
    fill?: boolean;
}>();

defineSlots<{
    default(): unknown;
    /** Beside the title, for example "Optional". */
    badge?(): unknown;
    action?(): unknown;
}>();

const titleId = useId();
</script>

<template>
    <section :aria-labelledby="titleId" :class="fill ? 'h-full' : undefined">
        <Card :class="fill ? 'h-full' : undefined">
            <CardContent :class="cn('flex flex-col gap-4', fill && 'flex-1')">
                <div class="flex items-start gap-3">
                    <ClaimIcon :icon="icon" class="mt-0.5 size-6 shrink-0" />
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <h2
                                :id="titleId"
                                class="text-surface-900 dark:text-surface-0 text-lg font-bold"
                            >
                                {{ title }}
                            </h2>
                            <slot name="badge" />
                        </div>
                        <p
                            v-if="description"
                            class="text-surface-600 dark:text-surface-300 text-sm"
                        >
                            {{ description }}
                        </p>
                    </div>
                    <slot name="action" />
                </div>
                <slot />
            </CardContent>
        </Card>
    </section>
</template>
