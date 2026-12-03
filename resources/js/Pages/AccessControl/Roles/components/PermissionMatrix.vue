<script setup lang="ts">
/**
 * Grouped, searchable checklist for a role. The catalogue arrives once with the
 * page, filtering is local, and the form submits names, never ids.
 */
import { computed, shallowRef, useId } from 'vue';
import { Search } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { Checkbox } from '@/Components/ui/checkbox';
import { Input } from '@/Components/ui/input';

type PermissionOption = Modules.AccessControl.Data.PermissionOptionData;

const {
    permissions,
    disabled = false,
    error = undefined,
} = defineProps<{
    permissions: readonly PermissionOption[];
    disabled?: boolean;
    error?: string;
}>();

const model = defineModel<string[]>({ required: true });

const uid = useId();
const query = shallowRef('');
const term = computed(() => query.value.trim().toUpperCase());
const selected = computed(() => new Set(model.value));

const visible = computed(() =>
    term.value === ''
        ? permissions
        : permissions.filter((permission) => permission.name.includes(term.value)),
);

const groups = computed(() => {
    const byName = new Map<string, PermissionOption[]>();

    for (const permission of visible.value) {
        const items = byName.get(permission.group) ?? [];
        items.push(permission);
        byName.set(permission.group, items);
    }

    return [...byName]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, items]) => {
            const count = items.filter((item) => selected.value.has(item.name)).length;

            return { name, items, count, all: count === items.length };
        });
});

const setSelection = (items: readonly PermissionOption[], checked: boolean): void => {
    const next = new Set(model.value);

    for (const item of items) {
        if (checked) {
            next.add(item.name);
        } else {
            next.delete(item.name);
        }
    }

    model.value = [...next].sort();
};

const visibleSelected = computed(
    () => visible.value.filter((permission) => selected.value.has(permission.name)).length,
);
const allVisibleSelected = computed(() => visibleSelected.value === visible.value.length);
const canClear = computed(() =>
    term.value === '' ? model.value.length > 0 : visibleSelected.value > 0,
);

/* With a filter active, clearing must not touch the permissions it hides. */
const clearShown = (): void => {
    if (term.value === '') {
        model.value = [];

        return;
    }

    setSelection(visible.value, false);
};

/* Names are unique uppercase identifiers; the sanitiser keeps the id valid. */
const idFor = (kind: 'permission' | 'group', name: string): string =>
    `${uid}-${kind}-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
</script>

<template>
    <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div class="relative w-full sm:max-w-sm">
                <Search
                    class="text-surface-400 pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                    aria-hidden="true"
                />
                <Input
                    v-model="query"
                    placeholder="Filter permissions…"
                    aria-label="Filter permissions"
                    class="pl-9"
                    :disabled="disabled"
                />
            </div>

            <div class="flex flex-wrap items-center gap-2">
                <span class="text-surface-600 dark:text-surface-300 text-xs tabular-nums">
                    {{ model.length }} of {{ permissions.length }} selected
                </span>
                <Button
                    size="sm"
                    variant="outline"
                    :disabled="disabled || allVisibleSelected"
                    @click="setSelection(visible, true)"
                >
                    {{ term === '' ? 'Select all' : `Select all shown (${visible.length})` }}
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    :disabled="disabled || !canClear"
                    @click="clearShown"
                >
                    {{ term === '' ? 'Clear all' : `Clear shown (${visibleSelected})` }}
                </Button>
            </div>
        </div>

        <div class="border-aq-shell-line max-h-[34rem] overflow-y-auto rounded-lg border">
            <p
                v-if="groups.length === 0"
                class="text-surface-600 dark:text-surface-300 px-4 py-10 text-center text-sm"
            >
                No permission matches “{{ query }}”.
            </p>
            <section
                v-for="group in groups"
                :key="group.name"
                role="group"
                :aria-labelledby="idFor('group', group.name)"
                :aria-describedby="error ? `${uid}-error` : undefined"
                class="border-aq-shell-line border-b last:border-b-0"
            >
                <header
                    class="border-aq-shell-line bg-surface-50/95 dark:bg-surface-800/95 sticky top-0 z-10 flex items-center justify-between gap-3 border-b px-4 py-2 backdrop-blur"
                >
                    <div class="flex min-w-0 items-center gap-2">
                        <h3
                            :id="idFor('group', group.name)"
                            class="text-surface-700 dark:text-surface-200 truncate text-xs font-semibold tracking-normal"
                        >
                            {{ group.name }}
                        </h3>
                        <span class="text-surface-500 dark:text-surface-300 text-xs tabular-nums">
                            {{ group.count }}/{{ group.items.length }}
                        </span>
                    </div>
                    <Button
                        size="sm"
                        variant="ghost"
                        class="h-7 px-2 text-xs"
                        :disabled="disabled"
                        @click="setSelection(group.items, !group.all)"
                    >
                        {{ group.all ? 'None' : 'All' }}
                    </Button>
                </header>

                <div class="grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-2 xl:grid-cols-3">
                    <label
                        v-for="permission in group.items"
                        :key="permission.name"
                        :for="idFor('permission', permission.name)"
                        class="text-surface-700 hover:bg-surface-50 dark:text-surface-200 dark:hover:bg-surface-800/60 flex min-w-0 items-center gap-2 rounded-sm px-1 py-0.5 text-sm transition-colors duration-150 motion-reduce:transition-none"
                    >
                        <Checkbox
                            :id="idFor('permission', permission.name)"
                            :model-value="selected.has(permission.name)"
                            :disabled="disabled"
                            @update:model-value="setSelection([permission], $event === true)"
                        />
                        <span class="truncate font-mono text-[0.8rem]" :title="permission.name">
                            {{ permission.name }}
                        </span>
                    </label>
                </div>
            </section>
        </div>

        <p v-if="error" :id="`${uid}-error`" class="text-aq-danger-strong text-sm font-medium">
            {{ error }}
        </p>
    </div>
</template>
