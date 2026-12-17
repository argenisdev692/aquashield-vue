<script setup lang="ts">
/**
 * Command list on Reka UI's Listbox: focus stays in the input, arrows move the
 * highlight and Enter selects. Filtering belongs to the consumer, which renders
 * only the matching items from `v-model:search`.
 */
import { nextTick, provide, useTemplateRef, watch, type HTMLAttributes } from 'vue';
import { ListboxRoot } from 'reka-ui';
import { cn } from '@/lib/utils';
import { COMMAND_SEARCH } from '.';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const search = defineModel<string>('search', { default: '' });

provide(COMMAND_SEARCH, search);

const listbox = useTemplateRef('listbox');

/* For a list that arrives after the keystroke that asked for it. */
defineExpose({ highlightFirstItem: (): void => listbox.value?.highlightFirstItem() });

// The first match is the one Enter activates after every keystroke.
watch(search, () => {
    void nextTick(() => listbox.value?.highlightFirstItem());
});
</script>

<template>
    <ListboxRoot
        ref="listbox"
        data-slot="command"
        :class="
            cn(
                'bg-surface-0 text-surface-700 dark:bg-surface-900 dark:text-surface-0 flex size-full flex-col overflow-hidden rounded-xl p-1',
                className,
            )
        "
    >
        <slot />
    </ListboxRoot>
</template>
