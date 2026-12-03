<script setup lang="ts">
import { inject, type HTMLAttributes } from 'vue';
import { ListboxFilter } from 'reka-ui';
import { Search } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { InputGroup, InputGroupAddon } from '@/Components/ui/input-group';
import { COMMAND_SEARCH } from '.';

const {
    placeholder = undefined,
    label,
    autoFocus = true,
    class: className = undefined,
} = defineProps<{
    placeholder?: string;
    /** Accessible name: a placeholder is not a label. */
    label: string;
    /** Off when the list sits inside a panel that has other fields. */
    autoFocus?: boolean;
    class?: HTMLAttributes['class'];
}>();

const search = inject(COMMAND_SEARCH);
</script>

<template>
    <div data-slot="command-input-wrapper" class="p-1 pb-0">
        <InputGroup class="border-surface-300 bg-surface-100 h-8 rounded-lg shadow-none">
            <ListboxFilter
                v-if="search !== undefined"
                v-model="search"
                :auto-focus="autoFocus"
                data-slot="input-group-control"
                :aria-label="label"
                :placeholder="placeholder"
                :class="
                    cn(
                        'w-full bg-transparent px-2 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
                        className,
                    )
                "
            />
            <InputGroupAddon>
                <Search class="size-4 shrink-0 opacity-50" aria-hidden="true" />
            </InputGroupAddon>
        </InputGroup>
    </div>
</template>
