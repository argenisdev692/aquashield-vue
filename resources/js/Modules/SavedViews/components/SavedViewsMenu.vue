<script setup lang="ts">
/**
 * Apply, save and delete a personal table view. The menu never builds a URL: it
 * hands the stored state back to `useCrudTable().apply`.
 */
import { computed, shallowRef, useId, watch } from 'vue';
import { Bookmark, Check, Plus, Trash2 } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';
import { vAutofocus } from '@/lib/autofocus';
import type { TableState } from '@/lib/table';
import { cn } from '@/lib/utils';
import { useSavedViews, type SavedView } from '../composables/useSavedViews';
import { isViewActive, viewToState, type SavedViewState } from '../view-state';

const { resource, state } = defineProps<{
    resource: 'users' | 'leads' | 'appointments' | 'backups' | 'activity';
    state: TableState;
}>();

const emit = defineEmits<{ apply: [state: SavedViewState] }>();

const nameId = `view-name-${useId()}`;
const open = shallowRef(false);
const saveOpen = shallowRef(false);
const deleteTarget = shallowRef<SavedView | null>(null);
const name = shallowRef('');

const { views, isLoading, isError, retry, save, remove } = useSavedViews(() => resource);

const activeView = computed(() => views.value.find((view) => isViewActive(view, state)) ?? null);

const apply = (view: SavedView): void => {
    emit('apply', viewToState(view));
    open.value = false;
};

const startSave = (): void => {
    open.value = false;
    save.reset();
    name.value = activeView.value?.name ?? '';
    saveOpen.value = true;
};

watch(saveOpen, (isOpen) => {
    if (!isOpen) {
        name.value = '';
    }
});

const submit = async (): Promise<void> => {
    const trimmed = name.value.trim();

    if (trimmed === '' || save.isLoading.value) {
        return;
    }

    await save.mutateAsync({ name: trimmed, state }).then(
        () => {
            saveOpen.value = false;
        },
        // The mutation's `error` is rendered inside the dialog.
        () => undefined,
    );
};

const confirmDelete = async (): Promise<void> => {
    if (deleteTarget.value === null || remove.isLoading.value) {
        return;
    }

    await remove.mutateAsync(deleteTarget.value.uuid).then(
        () => {
            deleteTarget.value = null;
        },
        () => undefined,
    );
};
</script>

<template>
    <Popover v-model:open="open">
        <PopoverTrigger as-child>
            <Button
                variant="outline"
                size="toolbar"
                :class="
                    cn(
                        activeView &&
                            'border-aq-accent/50 bg-aq-accent/10 text-surface-900 dark:border-aq-accent/50 dark:bg-aq-accent/15 dark:text-surface-0',
                    )
                "
            >
                <Bookmark
                    :class="cn('size-3.5', activeView && 'text-aq-accent')"
                    aria-hidden="true"
                />
                <span class="max-w-36 truncate">{{ activeView?.name ?? 'Views' }}</span>
                <span
                    v-if="views.length > 0"
                    class="bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                >
                    {{ views.length }}
                </span>
            </Button>
        </PopoverTrigger>

        <PopoverContent align="start" class="w-72 p-2" aria-label="Saved views">
            <p
                v-if="isLoading"
                role="status"
                class="text-surface-500 dark:text-surface-300 px-2 py-3 text-sm"
            >
                Loading views…
            </p>
            <div v-else-if="isError" class="flex flex-col gap-2 px-2 py-2">
                <p role="alert" class="text-destructive text-sm">
                    Saved views could not be loaded.
                </p>
                <Button size="sm" variant="outline" @click="retry">Try again</Button>
            </div>
            <p
                v-else-if="views.length === 0"
                class="text-surface-500 dark:text-surface-300 px-2 py-3 text-sm"
            >
                No saved views yet. Set your filters, then save the view.
            </p>
            <ul v-else class="flex flex-col gap-0.5">
                <li v-for="view in views" :key="view.uuid" class="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        :aria-current="activeView?.uuid === view.uuid ? 'true' : undefined"
                        :class="
                            cn(
                                'h-8 min-w-0 flex-1 justify-start gap-2 px-2 font-normal',
                                activeView?.uuid === view.uuid &&
                                    'bg-aq-accent/10 text-surface-900 dark:bg-aq-accent/15 dark:text-surface-0 font-medium',
                            )
                        "
                        @click="apply(view)"
                    >
                        <Check
                            :class="
                                cn(
                                    'text-aq-accent size-3.5 shrink-0',
                                    activeView?.uuid === view.uuid ? 'opacity-100' : 'opacity-0',
                                )
                            "
                            aria-hidden="true"
                        />
                        <span class="truncate">{{ view.name }}</span>
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        :aria-label="`Delete view ${view.name}`"
                        :disabled="remove.isLoading.value"
                        @click="deleteTarget = view"
                    >
                        <Trash2 class="size-3.5" aria-hidden="true" />
                    </Button>
                </li>
            </ul>

            <div class="border-surface-200/80 dark:border-surface-700 mt-1 border-t pt-2">
                <Button variant="ghost" size="sm" class="w-full justify-start" @click="startSave">
                    <Plus class="size-3.5" aria-hidden="true" />
                    {{
                        activeView
                            ? `Update “${activeView.name}” or save as…`
                            : 'Save current view…'
                    }}
                </Button>
            </div>
        </PopoverContent>
    </Popover>

    <CrudDialog
        v-model:open="saveOpen"
        title="Save the current view"
        description="Search, filters, sort and page size are stored. You can rename by saving under the same name."
        confirm-label="Save view"
        :loading="save.isLoading.value"
        :confirm-disabled="name.trim() === ''"
        @confirm="submit"
    >
        <form class="flex flex-col gap-1.5" @submit.prevent="submit">
            <label :for="nameId" class="text-surface-800 dark:text-surface-100 text-sm font-medium">
                View name
            </label>
            <Input
                :id="nameId"
                v-autofocus="true"
                :model-value="name"
                maxlength="60"
                placeholder="Open tickets this week"
                @update:model-value="name = String($event ?? '')"
            />
            <p v-if="save.error.value" role="alert" class="text-destructive text-xs font-medium">
                {{ save.error.value.message }}
            </p>
        </form>
    </CrudDialog>

    <CrudDialog
        :open="deleteTarget !== null"
        title="Delete this view?"
        description="The saved view is removed. The records it filtered stay untouched."
        confirm-label="Delete view"
        confirm-variant="destructive"
        :loading="remove.isLoading.value"
        :error="remove.error.value?.message"
        @update:open="(next) => !next && (deleteTarget = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            “{{ deleteTarget?.name }}” can be saved again at any time.
        </p>
    </CrudDialog>
</template>
