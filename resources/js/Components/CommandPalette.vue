<script setup lang="ts">
/**
 * Ctrl/⌘-K palette: a dialog holding an ARIA combobox. Focus stays in the input
 * and the active option moves with `aria-activedescendant`.
 */
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue';
import {
    DialogContent,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogRoot,
    DialogTitle,
} from 'reka-ui';
import { Search } from '@lucide/vue';
import { cn } from '@/lib/utils';
import type { Command } from '@/lib/commands';

const { commands } = defineProps<{ commands: readonly Command[] }>();
const open = defineModel<boolean>('open', { required: true });

const query = shallowRef('');
const active = shallowRef(0);
const listId = useId();
const list = useTemplateRef('list');

const filtered = computed(() => {
    const needle = query.value.trim().toLowerCase();

    return needle === ''
        ? commands
        : commands.filter((command) =>
              `${command.label} ${command.keywords ?? ''}`.toLowerCase().includes(needle),
          );
});

const groups = computed(() => {
    const buckets = new Map<string, { command: Command; index: number }[]>();

    filtered.value.forEach((command, index) => {
        const bucket = buckets.get(command.group) ?? [];
        bucket.push({ command, index });
        buckets.set(command.group, bucket);
    });

    return [...buckets].map(([label, items]) => ({ label, items }));
});

watch(open, (isOpen) => {
    if (!isOpen) {
        query.value = '';
        active.value = 0;
    }
});

watch(query, () => {
    active.value = 0;
});

// `aria-activedescendant` does not scroll: an off-screen row must not be run.
watch([active, query], () => {
    void nextTick(() => {
        const element = list.value?.querySelector<HTMLElement>(`[data-index="${active.value}"]`);
        element?.scrollIntoView?.({ block: 'nearest' });
    });
});

const run = (command: Command | undefined): void => {
    if (command) {
        open.value = false;
        command.run();
    }
};

const onKeydown = (event: KeyboardEvent): void => {
    const total = filtered.value.length;

    if (event.key === 'Enter') {
        event.preventDefault();
        run(filtered.value[active.value]);

        return;
    }

    const moves: Record<string, number> = {
        ArrowDown: total === 0 ? 0 : (active.value + 1) % total,
        ArrowUp: total === 0 ? 0 : (active.value - 1 + total) % total,
        Home: 0,
        End: Math.max(total - 1, 0),
    };
    const next = moves[event.key];

    if (next !== undefined) {
        event.preventDefault();
        active.value = next;
    }
};

const optionId = (index: number): string => `${listId}-option-${index}`;

const KBD =
    'inline-flex h-5 min-w-5 items-center justify-center rounded border border-surface-200 bg-surface-50 px-1 font-sans text-[10px] font-medium text-surface-600 dark:border-surface-700 dark:bg-surface-800 dark:text-surface-300';
</script>

<template>
    <DialogRoot v-model:open="open">
        <DialogPortal>
            <DialogOverlay class="bg-aq-overlay/50 fixed inset-0 z-50 backdrop-blur-sm" />
            <DialogContent
                data-slot="command-palette"
                class="border-surface-200 bg-surface-0 text-surface-700 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-0 fixed top-1/2 left-1/2 z-50 max-h-[80vh] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border shadow-2xl outline-none"
            >
                <DialogTitle class="sr-only">Command palette</DialogTitle>
                <DialogDescription class="sr-only">
                    Search for a command or destination
                </DialogDescription>

                <div
                    class="border-surface-200 dark:border-surface-700 flex items-center gap-3 border-b px-4 py-3"
                >
                    <Search class="text-surface-500 size-4" aria-hidden="true" />
                    <input
                        v-model="query"
                        type="text"
                        role="combobox"
                        aria-expanded="true"
                        :aria-controls="listId"
                        :aria-activedescendant="filtered.length ? optionId(active) : undefined"
                        aria-autocomplete="list"
                        aria-label="Search commands"
                        placeholder="Search commands…"
                        autocomplete="off"
                        spellcheck="false"
                        class="text-surface-900 placeholder:text-surface-500 focus-visible:outline-aq-focus dark:text-surface-0 dark:placeholder:text-surface-400 h-12 w-full bg-transparent text-sm transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
                        @keydown="onKeydown"
                    />
                    <kbd :class="KBD">esc</kbd>
                </div>

                <p
                    v-if="filtered.length === 0"
                    role="status"
                    class="text-surface-500 dark:text-surface-300 px-3 py-8 text-center text-sm"
                >
                    No commands match “{{ query }}”.
                </p>
                <div
                    :id="listId"
                    ref="list"
                    role="listbox"
                    aria-label="Commands"
                    class="max-h-80 overflow-y-auto p-2"
                >
                    <div
                        v-for="group in groups"
                        :key="group.label"
                        role="group"
                        :aria-label="group.label"
                    >
                        <p
                            aria-hidden="true"
                            class="text-surface-500 dark:text-surface-300 px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase"
                        >
                            {{ group.label }}
                        </p>
                        <div
                            v-for="{ command, index } in group.items"
                            :id="optionId(index)"
                            :key="command.id"
                            :data-index="index"
                            role="option"
                            :aria-selected="index === active"
                            :class="
                                cn(
                                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-100 motion-reduce:transition-none',
                                    index === active
                                        ? 'bg-surface-100 text-surface-900 dark:bg-surface-800 dark:text-surface-0'
                                        : 'text-surface-700 dark:text-surface-200',
                                )
                            "
                            @mouseenter="active = index"
                            @click="run(command)"
                        >
                            <component
                                :is="command.icon"
                                class="text-aq-accent size-4 shrink-0"
                                aria-hidden="true"
                            />
                            <span class="truncate">{{ command.label }}</span>
                        </div>
                    </div>
                </div>

                <div
                    class="border-surface-200 text-surface-500 dark:border-surface-700 dark:text-surface-300 flex items-center gap-4 border-t px-4 py-2.5 text-[11px]"
                >
                    <span class="flex items-center gap-1">
                        <kbd :class="KBD">↑</kbd><kbd :class="KBD">↓</kbd> navigate
                    </span>
                    <span class="flex items-center gap-1"><kbd :class="KBD">↵</kbd> select</span>
                    <span class="flex items-center gap-1"><kbd :class="KBD">esc</kbd> close</span>
                </div>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>
