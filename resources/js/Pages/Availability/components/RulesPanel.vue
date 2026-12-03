<script setup lang="ts">
/**
 * The weekly opening hours behind every open day. The list is Inertia state; a
 * saved, deleted or restored window asks the page to reload it.
 */
import { shallowRef } from 'vue';
import { Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { useAvailabilityMutations } from '@/Modules/LeadAppointment/composables/useAvailabilityMutations';
import RuleDialog from './RuleDialog.vue';

type Rule = Modules.LeadAppointment.Application.Dtos.AvailabilityRuleData;

const { rules, trashedRules, trashedRulesLimited, canCreate, canUpdate, canDelete, canRestore } =
    defineProps<{
        rules: Rule[];
        /** Soft-deleted windows, so a delete is not one-way in the UI. */
        trashedRules: Rule[];
        trashedRulesLimited: boolean;
        canCreate: boolean;
        canUpdate: boolean;
        canDelete: boolean;
        canRestore: boolean;
    }>();

const emit = defineEmits<{ changed: [] }>();

const { deleteRule, restoreRule, isDeleting, isRestoring } = useAvailabilityMutations();
/* `null` is closed; `rule: null` creates. */
const editor = shallowRef<{ rule: Rule | null } | null>(null);
const pendingDelete = shallowRef<Rule | null>(null);
const deleteError = shallowRef<string | null>(null);
const restoreError = shallowRef<string | null>(null);

const messageOf = (cause: unknown, fallback: string): string =>
    cause instanceof Error && cause.message !== '' ? cause.message : fallback;

const askDelete = (rule: Rule): void => {
    deleteError.value = null;
    pendingDelete.value = rule;
};

const confirmDelete = async (): Promise<void> => {
    const target = pendingDelete.value;

    if (target === null || isDeleting.value) {
        return;
    }

    try {
        await deleteRule(target.uuid);
    } catch (cause) {
        deleteError.value = messageOf(cause, 'The window could not be deleted. Try again.');

        return;
    }

    pendingDelete.value = null;
    emit('changed');
};

const restore = async (rule: Rule): Promise<void> => {
    restoreError.value = null;

    try {
        await restoreRule(rule.uuid);
        emit('changed');
    } catch (cause) {
        restoreError.value = messageOf(cause, 'The window could not be restored. Try again.');
    }
};
</script>

<template>
    <section
        aria-labelledby="weekly-hours-heading"
        class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border"
    >
        <div
            class="border-surface-200 dark:border-surface-800 flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3"
        >
            <div>
                <h2
                    id="weekly-hours-heading"
                    class="text-surface-900 dark:text-surface-0 text-sm font-semibold"
                >
                    Weekly opening hours
                </h2>
                <p class="text-surface-500 dark:text-surface-300 mt-0.5 text-xs">
                    The fallback for every day with no exception.
                </p>
            </div>
            <Button v-if="canCreate" variant="outline" @click="editor = { rule: null }">
                <Plus class="size-4" aria-hidden="true" />
                Add window
            </Button>
        </div>

        <p
            v-if="rules.length === 0"
            class="text-surface-500 dark:text-surface-300 px-4 py-6 text-sm"
        >
            No weekly window is configured, so every day starts closed until an exception opens it.
        </p>
        <div v-else class="overflow-x-auto">
            <table class="w-full text-sm">
                <caption class="sr-only">
                    Weekly availability windows
                </caption>
                <thead>
                    <tr
                        class="text-surface-500 dark:text-surface-300 text-left text-xs font-semibold"
                    >
                        <th scope="col" class="px-4 py-2">Day</th>
                        <th scope="col" class="px-4 py-2">Window</th>
                        <th scope="col" class="px-4 py-2 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="rule in rules"
                        :key="rule.uuid"
                        class="border-surface-100 dark:border-surface-800 border-t"
                    >
                        <td class="text-surface-800 dark:text-surface-100 px-4 py-2 font-medium">
                            {{ rule.day_label }}
                        </td>
                        <td class="text-surface-600 dark:text-surface-300 px-4 py-2 tabular-nums">
                            {{ rule.start_time }}–{{ rule.end_time }}
                            <Tag v-if="!rule.is_available" variant="outline" class="ml-2">
                                Closed
                            </Tag>
                        </td>
                        <td class="px-4 py-2">
                            <div class="flex items-center justify-end gap-1">
                                <Button
                                    v-if="canUpdate"
                                    variant="ghost"
                                    size="icon-sm"
                                    :aria-label="`Edit ${rule.day_label} window`"
                                    @click="editor = { rule }"
                                >
                                    <Pencil class="size-4" aria-hidden="true" />
                                </Button>
                                <Button
                                    v-if="canDelete"
                                    variant="ghost"
                                    size="icon-sm"
                                    :aria-label="`Delete ${rule.day_label} window`"
                                    @click="askDelete(rule)"
                                >
                                    <Trash2 class="size-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div
            v-if="canRestore && trashedRules.length > 0"
            class="border-surface-200 dark:border-surface-800 border-t px-4 py-3"
        >
            <h3 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                Deleted weekly windows
            </h3>
            <p class="text-surface-500 dark:text-surface-300 mt-0.5 text-xs">
                These weekdays stay closed until a window is restored.
            </p>
            <p v-if="trashedRulesLimited" class="text-aq-warning-strong mt-1 text-xs">
                Showing a bounded set of deleted windows. Older deleted windows are not shown here.
            </p>
            <p
                v-if="restoreError !== null"
                role="alert"
                class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mt-2 rounded-lg border px-3 py-2 text-sm"
            >
                {{ restoreError }}
            </p>
            <ul class="mt-2 flex flex-col gap-1.5">
                <li
                    v-for="rule in trashedRules"
                    :key="rule.uuid"
                    class="border-surface-200 dark:border-surface-700 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                    <span
                        class="text-surface-600 dark:text-surface-300 flex flex-wrap items-center gap-2"
                    >
                        <span class="text-surface-800 dark:text-surface-100 font-medium">
                            {{ rule.day_label }}
                        </span>
                        <span class="tabular-nums">{{ rule.start_time }}–{{ rule.end_time }}</span>
                        <Tag variant="destructive">Deleted</Tag>
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        :disabled="isRestoring"
                        @click="restore(rule)"
                    >
                        <RotateCcw class="size-3.5" aria-hidden="true" />
                        Restore
                    </Button>
                </li>
            </ul>
        </div>

        <RuleDialog
            v-if="editor !== null"
            :key="editor.rule?.uuid ?? 'new'"
            :rule="editor.rule"
            @close="editor = null"
            @saved="emit('changed')"
        />

        <CrudDialog
            :open="pendingDelete !== null"
            title="Delete this weekly window?"
            :description="
                pendingDelete === null
                    ? undefined
                    : `${pendingDelete.day_label} ${pendingDelete.start_time}–${pendingDelete.end_time} stops opening that weekday.`
            "
            confirm-label="Delete window"
            confirm-variant="destructive"
            :loading="isDeleting"
            :error="deleteError"
            @update:open="(next) => !next && (pendingDelete = null)"
            @confirm="confirmDelete"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                Exceptions and appointments are not changed. You can add the window again.
            </p>
        </CrudDialog>
    </section>
</template>
