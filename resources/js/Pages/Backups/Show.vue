<script setup lang="ts">
/** One backup archive: details, audit trail, quarantine and restore. */
import { computed, onUnmounted, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { Database, Download, TriangleAlert } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { formatUtcDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { backup, activities, can, quarantineDays } = defineProps<{
    backup: Modules.Backups.Data.BackupArchiveData;
    activities: Modules.Backups.Data.BackupActivityData[];
    /** Quarantine window the purge command enforces, in days. */
    quarantineDays: number;
    can: { download: boolean; delete: boolean; restore: boolean };
}>();

const ACTION_TIMEOUT_MS = 30_000;
const TIMEOUT_MESSAGE = 'The request timed out. Refresh the archive status and try again.';

const confirmOpen = shallowRef(false);
const restoring = shallowRef(false);
const quarantining = shallowRef(false);
const actionError = shallowRef<string | null>(null);

let watchdog: number | null = null;

const clearWatchdog = (): void => {
    if (watchdog !== null) {
        window.clearTimeout(watchdog);
        watchdog = null;
    }
};

onUnmounted(clearWatchdog);

/* A stalled write must not leave the control disabled forever. */
const options = (pending: { value: boolean }, fallback: string) => {
    clearWatchdog();
    pending.value = true;
    actionError.value = null;

    return {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            actionError.value = message;
        }, fallback),
        onCancelToken: (token: { cancel: () => void }) => {
            watchdog = window.setTimeout(token.cancel, ACTION_TIMEOUT_MS);
        },
        onCancel: () => {
            actionError.value = TIMEOUT_MESSAGE;
        },
        onFinish: () => {
            clearWatchdog();
            pending.value = false;
        },
    };
};

const restore = (): void => {
    if (!restoring.value) {
        router.patch(
            `/backups/${backup.uuid}/restore`,
            {},
            options(restoring, 'The archive could not be restored. Try again.'),
        );
    }
};

const askQuarantine = (): void => {
    actionError.value = null;
    confirmOpen.value = true;
};

const confirmQuarantine = (): void => {
    if (!quarantining.value) {
        router.delete(`/backups/${backup.uuid}`, {
            ...options(quarantining, 'The archive could not be quarantined. Try again.'),
            onSuccess: () => {
                confirmOpen.value = false;
            },
        });
    }
};

const age = computed(() => (backup.age_days === 0 ? 'Today' : `${backup.age_days} days`));
const days = computed(() => `${quarantineDays} ${quarantineDays === 1 ? 'day' : 'days'}`);

const details = computed(() => [
    { label: 'Filename', value: backup.filename, valueClass: 'truncate font-mono' },
    { label: 'Destination', value: backup.disk },
    { label: 'Taken', value: formatUtcDateTime(backup.taken_at), valueClass: 'tabular-nums' },
    { label: 'Size', value: backup.size_human, valueClass: 'tabular-nums' },
    { label: 'Age', value: age.value, valueClass: 'tabular-nums' },
    { label: 'Archive ID', value: backup.uuid, valueClass: 'truncate font-mono text-xs' },
]);

const CARD =
    'border-aq-shell-line bg-surface-0 dark:bg-surface-900 rounded-xl border p-6 shadow-sm';
const MUTED = 'text-surface-600 dark:text-surface-300';
</script>

<template>
    <Head :title="`${backup.filename} · Backup`" />
    <PageHeader title="Backup details" />

    <nav aria-label="Breadcrumb" class="my-4">
        <ol class="flex flex-wrap items-center gap-1.5 text-sm" :class="MUTED">
            <li>
                <Link
                    href="/backups"
                    class="hover:text-aq-accent-text focus-visible:outline-aq-focus rounded-sm underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                    Database backups
                </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li
                class="text-surface-900 dark:text-surface-0 truncate font-medium"
                aria-current="page"
            >
                {{ backup.filename }}
            </li>
        </ol>
    </nav>

    <div
        v-if="backup.is_trashed"
        role="status"
        class="border-aq-danger/40 bg-aq-danger/10 mb-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"
    >
        <TriangleAlert class="text-aq-danger-strong size-5" aria-hidden="true" />
        <p class="text-aq-danger-strong min-w-0 flex-1 text-sm">
            This archive is quarantined. It is not offered for download and is deleted permanently
            after {{ quarantineDays }} days.
        </p>
        <Button v-if="can.restore" :disabled="restoring" @click="restore">
            {{ restoring ? 'Restoring…' : 'Restore archive' }}
        </Button>
    </div>

    <p
        v-if="actionError !== null && !confirmOpen"
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mb-4 rounded-lg border px-3 py-2 text-sm font-medium"
    >
        {{ actionError }}
    </p>

    <section :class="CARD" aria-labelledby="backup-heading">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span
                class="bg-primary-100 text-primary-600 dark:bg-primary-900/30 grid size-12 shrink-0 place-items-center rounded-xl"
            >
                <Database class="size-5" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                    <h2
                        id="backup-heading"
                        class="text-surface-900 dark:text-surface-0 truncate font-mono text-lg font-semibold tracking-tight"
                    >
                        {{ backup.filename }}
                    </h2>
                    <Tag v-if="backup.is_newest">Newest</Tag>
                    <Tag v-if="backup.is_trashed" variant="warning">Quarantined</Tag>
                    <Tag v-if="!backup.is_newest && !backup.is_trashed">Active</Tag>
                </div>
                <p class="mt-1 text-sm" :class="MUTED">
                    {{ backup.disk }} · {{ backup.size_human }} ·
                    {{ backup.age_days === 0 ? 'taken today' : `${backup.age_days} days old` }}
                </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                <!-- A file download, so a plain anchor and not an Inertia visit. -->
                <Button v-if="can.download && !backup.is_trashed" as-child size="lg">
                    <a :href="`/backups/${backup.uuid}/download`">
                        <Download class="size-4" aria-hidden="true" />
                        Download
                    </a>
                </Button>
                <Button
                    v-if="can.delete && !backup.is_trashed"
                    variant="destructive"
                    @click="askQuarantine"
                >
                    Quarantine
                </Button>
            </div>
        </div>
    </section>

    <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div class="space-y-6">
            <section :class="CARD" aria-labelledby="details-heading">
                <h2
                    id="details-heading"
                    class="text-surface-900 dark:text-surface-0 text-base font-semibold"
                >
                    Archive details
                </h2>
                <dl class="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <div v-for="detail in details" :key="detail.label">
                        <dt class="text-xs font-semibold tracking-wide uppercase" :class="MUTED">
                            {{ detail.label }}
                        </dt>
                        <dd
                            class="text-surface-900 dark:text-surface-0 mt-0.5 text-sm"
                            :class="detail.valueClass"
                        >
                            {{ detail.value }}
                        </dd>
                    </div>
                </dl>
            </section>

            <section :class="CARD" aria-labelledby="audit-heading">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <h2
                        id="audit-heading"
                        class="text-surface-900 dark:text-surface-0 text-base font-semibold"
                    >
                        Audit trail
                    </h2>
                    <span class="text-xs" :class="MUTED">
                        Last {{ activities.length }} event(s) for this archive
                    </span>
                </div>
                <p v-if="activities.length === 0" class="mt-3 text-sm" :class="MUTED">
                    No audit entries have been recorded for this archive yet.
                </p>
                <ol v-else class="mt-4 space-y-3">
                    <li
                        v-for="entry in activities"
                        :key="entry.uuid"
                        class="border-aq-shell-line rounded-lg border px-3 py-2.5"
                    >
                        <div class="flex flex-wrap items-center gap-2">
                            <Tag>{{ entry.event }}</Tag>
                            <span class="text-surface-900 dark:text-surface-0 text-sm">
                                {{ entry.description }}
                            </span>
                            <time
                                class="ml-auto text-xs tabular-nums"
                                :class="MUTED"
                                :datetime="entry.created_at"
                            >
                                {{ formatUtcDateTime(entry.created_at) }}
                            </time>
                        </div>
                        <p class="mt-1 text-xs" :class="MUTED">
                            {{ entry.causer_name ?? 'System' }}
                            <template v-if="entry.properties?.disk !== undefined">
                                · {{ entry.properties.disk }}
                            </template>
                        </p>
                    </li>
                </ol>
            </section>
        </div>

        <aside class="space-y-4">
            <section :class="CARD">
                <h2 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    Retention
                </h2>
                <dl class="mt-3 space-y-2.5 text-sm">
                    <div class="flex items-center justify-between gap-3">
                        <dt :class="MUTED">Quarantine window</dt>
                        <dd class="text-surface-900 dark:text-surface-0 text-end tabular-nums">
                            {{ days }}
                        </dd>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                        <dt :class="MUTED">Newest protected</dt>
                        <dd class="text-surface-900 dark:text-surface-0 text-end">
                            {{ backup.is_newest ? 'Yes' : 'No' }}
                        </dd>
                    </div>
                </dl>
                <p class="mt-3 text-xs" :class="MUTED">
                    Irreversible deletion is a console command with a dry run, not a web request.
                </p>
            </section>
            <section :class="CARD">
                <h2 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    Restore runbook
                </h2>
                <p class="mt-2 text-xs" :class="MUTED">
                    Restoring the database is out of band: maintenance mode, verify the archive,
                    replay with the database client. The panel never drops the live schema.
                </p>
            </section>
        </aside>
    </div>

    <CrudDialog
        v-model:open="confirmOpen"
        title="Move this archive to quarantine?"
        :description="`${backup.filename} (${backup.disk}) stays restorable for ${quarantineDays} days, then the retention command deletes it.`"
        confirm-label="Quarantine"
        confirm-variant="destructive"
        :loading="quarantining"
        :error="actionError"
        @confirm="confirmQuarantine"
    >
        <p class="text-sm" :class="MUTED">
            Quarantine is reversible from this page. The archive is not offered for download while
            it is quarantined.
        </p>
    </CrudDialog>
</template>
