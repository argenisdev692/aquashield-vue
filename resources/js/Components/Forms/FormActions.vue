<script setup lang="ts">
/** Submit + optional Cancel. */
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import AppButton from './AppButton.vue';

const {
    submitLabel = 'Save',
    cancelLabel = undefined,
    loading = false,
    disabled = false,
    class: className = undefined,
} = defineProps<{
    submitLabel?: string;
    cancelLabel?: string;
    loading?: boolean;
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ cancel: [] }>();
</script>

<template>
    <div :class="cn('flex flex-col gap-3 sm:flex-row sm:justify-end', className)">
        <Button
            v-if="cancelLabel"
            variant="outline"
            class="h-11 min-w-28 rounded-md"
            :disabled="loading || disabled"
            @click="emit('cancel')"
        >
            {{ cancelLabel }}
        </Button>
        <AppButton type="submit" class="min-w-28" :loading="loading" :disabled="disabled">
            {{ submitLabel }}
        </AppButton>
    </div>
</template>
