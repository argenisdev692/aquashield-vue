<script setup lang="ts">
/**
 * One place on the claim (a person or a company): who holds it now, with
 * Choose / Change / Remove. The same shape as the property's people list.
 */
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { OUTLINE_ACCENT } from '../definitions';

const {
    title,
    required = false,
    name,
    detail = undefined,
    isNew = false,
    error = undefined,
    field,
    removable = true,
} = defineProps<{
    title: string;
    required?: boolean;
    /** The chosen name, or null while the place is empty. */
    name: string | null;
    detail?: string;
    isNew?: boolean;
    error?: string;
    /** The error summary sends focus to the button carrying this name. */
    field: string;
    removable?: boolean;
}>();

const emit = defineEmits<{ choose: []; remove: [] }>();

const remove = (event: MouseEvent): void => {
    // This button leaves: land on the one that fills the place again.
    (event.currentTarget as HTMLElement).parentElement?.querySelector('button')?.focus();
    emit('remove');
};
</script>

<template>
    <div
        role="group"
        :aria-label="title"
        class="border-aq-content-line flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
    >
        <div class="min-w-0">
            <p class="text-surface-600 dark:text-surface-300 text-xs font-semibold">
                {{ title }}
                <span v-if="required" class="text-aq-danger-strong"> *</span>
                <template v-else> (optional)</template>
            </p>
            <p
                class="text-surface-900 dark:text-surface-0 flex flex-wrap items-center gap-2 text-sm font-semibold wrap-anywhere"
            >
                {{ name ?? 'Nobody yet' }}
                <Tag v-if="isNew" variant="success">New</Tag>
            </p>
            <p v-if="detail" class="text-surface-600 dark:text-surface-300 text-xs wrap-anywhere">
                {{ detail }}
            </p>
        </div>
        <div class="flex gap-2">
            <Button
                type="button"
                variant="outline"
                size="sm"
                :class="OUTLINE_ACCENT"
                :data-field="field"
                :aria-label="`${name === null ? 'Choose' : 'Change'} ${title.toLowerCase()}`"
                @click="emit('choose')"
            >
                {{ name === null ? 'Choose' : 'Change' }}
            </Button>
            <Button
                v-if="name !== null && removable"
                type="button"
                variant="ghost"
                size="sm"
                :aria-label="`Remove ${title.toLowerCase()}`"
                @click="remove"
            >
                Remove
            </Button>
        </div>
        <p v-if="error" role="alert" class="text-aq-danger-strong w-full text-sm">{{ error }}</p>
    </div>
</template>
