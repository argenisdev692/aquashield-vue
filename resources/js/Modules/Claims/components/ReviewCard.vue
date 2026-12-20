<script setup lang="ts">
/** One step of the review: its facts, and Edit to go back to it. */
import type { Component } from 'vue';
import { Pencil } from '@lucide/vue';
import NotSet from '@/Components/NotSet.vue';
import { Button } from '@/Components/ui/button';
import { OUTLINE_ACCENT } from '../definitions';
import ClaimSection from './ClaimSection.vue';

const { icon, title, rows } = defineProps<{
    icon: Component;
    title: string;
    rows: ReadonlyArray<readonly [string, string]>;
}>();

const emit = defineEmits<{ edit: [] }>();
</script>

<template>
    <ClaimSection :icon="icon" :title="title">
        <template #action>
            <Button
                type="button"
                variant="outline"
                size="sm"
                :class="OUTLINE_ACCENT"
                :aria-label="`Edit ${title.toLowerCase()}`"
                @click="emit('edit')"
            >
                <Pencil class="size-3.5" aria-hidden="true" />
                Edit
            </Button>
        </template>
        <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div v-for="[label, value] in rows" :key="label" class="min-w-0">
                <dt class="text-surface-600 dark:text-surface-300 text-xs">{{ label }}</dt>
                <dd
                    class="text-surface-900 dark:text-surface-0 text-sm font-medium wrap-anywhere whitespace-pre-line"
                >
                    <NotSet v-if="value === ''" />
                    <template v-else>{{ value }}</template>
                </dd>
            </div>
        </dl>
    </ClaimSection>
</template>
