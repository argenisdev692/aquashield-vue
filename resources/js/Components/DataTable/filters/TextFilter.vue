<script setup lang="ts">
import { useId } from 'vue';
import { X } from '@lucide/vue';
import { Input } from '@/Components/ui/input';

const {
    name,
    label,
    placeholder = undefined,
    disabled = false,
} = defineProps<{ name: string; label: string; placeholder?: string; disabled?: boolean }>();

const model = defineModel<string>({ required: true });
const id = `filter-${name}-${useId()}`;
</script>

<template>
    <div class="flex flex-col gap-1.5">
        <label :for="id" class="text-surface-700 dark:text-surface-200 text-sm font-medium">
            {{ label }}
        </label>
        <div class="relative">
            <Input
                :id="id"
                :model-value="model"
                :name="name"
                type="text"
                :placeholder="placeholder"
                :disabled="disabled"
                class="dark:bg-surface-900 h-9 w-full pr-8 text-sm"
                @update:model-value="model = String($event ?? '')"
            />
            <button
                v-if="model !== ''"
                type="button"
                :disabled="disabled"
                :aria-label="`Clear ${label}`"
                class="text-surface-500 hover:bg-surface-100 hover:text-surface-800 dark:hover:bg-surface-800 dark:hover:text-surface-100 absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md transition-colors duration-150 motion-reduce:transition-none"
                @click="model = ''"
            >
                <X class="size-3.5" aria-hidden="true" />
            </button>
        </div>
    </div>
</template>
