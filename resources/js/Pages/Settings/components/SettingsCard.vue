<script setup lang="ts">
/** The one surface every settings section uses. Slots: icon, action, default. */
defineProps<{ title: string; description?: string }>();
</script>

<template>
    <section
        class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 overflow-hidden rounded-2xl border shadow-sm"
    >
        <header
            class="border-aq-shell-line/70 flex flex-wrap items-start gap-3 border-b px-5 py-4 sm:px-6"
        >
            <span
                v-if="$slots.icon"
                class="bg-aq-accent/10 text-aq-accent-text grid size-9 shrink-0 place-items-center rounded-xl"
            >
                <slot name="icon" />
            </span>
            <div class="min-w-0 flex-1">
                <h2
                    class="font-heading text-surface-900 dark:text-surface-0 text-base font-semibold"
                >
                    {{ title }}
                </h2>
                <p v-if="description" class="text-surface-600 dark:text-surface-300 mt-0.5 text-sm">
                    {{ description }}
                </p>
            </div>
            <div v-if="$slots.action" class="shrink-0">
                <slot name="action" />
            </div>
        </header>
        <div class="px-5 py-5 sm:px-6">
            <slot />
        </div>
    </section>
</template>
