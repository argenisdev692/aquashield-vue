<script setup lang="ts">
/**
 * The other side of the relation: the properties of a customer, or the people of
 * a property. Each row carries the role, and the link can be added, changed or
 * removed from either screen.
 */
import { computed, shallowRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { Link2, UserRoundCog, Unlink } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import LinkDialog from './LinkDialog.vue';

export interface LinkedRecord {
    uuid: string;
    title: string;
    detail: string | null;
    role: string;
    /** `null` when the user may not open that record. */
    href: string | null;
}

const {
    heading,
    noun,
    records,
    roles,
    canLink,
    canUnlink,
    optionsUrl,
    linkUrl,
    defaultRole,
    emptyText,
    searchLabel,
} = defineProps<{
    heading: string;
    /** What one record is: `property` or `customer`. */
    noun: string;
    records: readonly LinkedRecord[];
    roles: readonly Shared.Application.DTOs.SelectOptionData[];
    canLink: boolean;
    canUnlink: boolean;
    optionsUrl: string;
    linkUrl: (uuid: string) => string;
    defaultRole: string;
    emptyText: string;
    searchLabel: string;
}>();

defineSlots<{ actions(): unknown }>();

const roleLabel = computed(
    () => new Map(roles.map((role): [string, string] => [role.value, role.label])),
);

const linking = shallowRef(false);
const editing = shallowRef<LinkedRecord | null>(null);
const unlinking = shallowRef<LinkedRecord | null>(null);
const unlinkPending = shallowRef(false);
const unlinkError = shallowRef<string | null>(null);

const askUnlink = (record: LinkedRecord): void => {
    unlinkError.value = null;
    unlinking.value = record;
};

const confirmUnlink = (): void => {
    const target = unlinking.value;

    if (target === null || unlinkPending.value) {
        return;
    }

    unlinkPending.value = true;
    unlinkError.value = null;
    router.delete(linkUrl(target.uuid), {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            unlinkError.value = message;
        }, 'The link could not be removed. Try again.'),
        onSuccess: () => {
            unlinking.value = null;
        },
        onFinish: () => {
            unlinkPending.value = false;
        },
    });
};

const actionsFor = (record: LinkedRecord): DataTableRowAction[] => [
    ...(canLink
        ? [{ label: 'Change role', icon: UserRoundCog, onSelect: () => (editing.value = record) }]
        : []),
    ...(canUnlink
        ? [{ label: 'Unlink', icon: Unlink, destructive: true, onSelect: () => askUnlink(record) }]
        : []),
];
</script>

<template>
    <Card>
        <CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle>{{ heading }} ({{ records.length }})</CardTitle>
            <div class="flex flex-wrap gap-2">
                <Button v-if="canLink" variant="outline" size="sm" @click="linking = true">
                    <Link2 class="size-4" aria-hidden="true" />
                    Link existing
                </Button>
                <slot name="actions" />
            </div>
        </CardHeader>
        <CardContent>
            <p
                v-if="records.length === 0"
                class="text-surface-600 dark:text-surface-300 py-4 text-sm"
            >
                {{ emptyText }}
            </p>
            <ul v-else class="divide-surface-200 dark:divide-surface-800 divide-y">
                <li
                    v-for="record in records"
                    :key="record.uuid"
                    class="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                >
                    <div class="min-w-0 flex-1">
                        <Link
                            v-if="record.href"
                            :href="record.href"
                            class="text-aq-accent-text focus-visible:outline-aq-focus block font-medium wrap-break-word transition-colors duration-150 hover:underline focus-visible:outline-2 motion-reduce:transition-none"
                        >
                            {{ record.title }}
                        </Link>
                        <span
                            v-else
                            class="text-surface-900 dark:text-surface-0 block font-medium wrap-break-word"
                        >
                            {{ record.title }}
                        </span>
                        <span
                            v-if="record.detail"
                            class="text-surface-600 dark:text-surface-300 block text-sm"
                        >
                            {{ record.detail }}
                        </span>
                    </div>
                    <Tag variant="outline">{{ roleLabel.get(record.role) ?? record.role }}</Tag>
                    <DataTableRowActions
                        :label="`Actions for ${record.title}`"
                        :actions="actionsFor(record)"
                    />
                </li>
            </ul>
        </CardContent>
    </Card>

    <LinkDialog
        v-if="linking"
        :title="`Link a ${noun}`"
        :roles="roles"
        :link-url="linkUrl"
        :options-url="optionsUrl"
        :search-label="searchLabel"
        :default-role="defaultRole"
        @close="linking = false"
    />

    <LinkDialog
        v-if="editing"
        title="Change role"
        :roles="roles"
        :link-url="linkUrl"
        :default-role="editing.role"
        :record="{ uuid: editing.uuid, title: editing.title }"
        @close="editing = null"
    />

    <CrudDialog
        :open="unlinking !== null"
        :title="`Unlink ${noun}?`"
        :description="`Only the link is removed. The ${noun} stays on file.`"
        confirm-label="Unlink"
        confirm-variant="destructive"
        :loading="unlinkPending"
        :error="unlinkError"
        @update:open="(open) => !open && (unlinking = null)"
        @confirm="confirmUnlink"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ unlinking?.title }}</p>
    </CrudDialog>
</template>
