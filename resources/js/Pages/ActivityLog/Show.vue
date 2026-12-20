<script setup lang="ts">
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { History } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';

defineOptions({ layout: AppLayout });

const { activity } = defineProps<{ activity: Modules.ActivityLog.Data.ActivityEntryData }>();

const properties = computed(() => Object.entries(activity.properties ?? {}));
const facts = computed(() => [
    { label: 'Recorded', value: formatDateTime(activity.created_at) },
    { label: 'Causer', value: activity.causer_name ?? 'System' },
    { label: 'Subject', value: activity.subject_type ?? '—' },
    { label: 'Entry ID', value: activity.uuid },
]);

const formatProperty = (value: unknown): string =>
    Array.isArray(value) ? value.join(', ') : String(value);
</script>

<template>
    <Head :title="`${activity.event} · Activity log`" />
    <PageHeader title="Activity entry" />

    <nav aria-label="Breadcrumb" class="mt-6 mb-4">
        <ol
            class="text-surface-600 dark:text-surface-300 flex flex-wrap items-center gap-1.5 text-sm"
        >
            <li>
                <Link
                    href="/activity"
                    class="hover:text-aq-accent-text focus-visible:outline-aq-focus rounded-sm underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                    Activity log
                </Link>
            </li>
            <li aria-hidden="true" class="text-surface-400 text-xs">›</li>
            <li
                class="text-surface-900 dark:text-surface-0 truncate font-medium"
                aria-current="page"
            >
                {{ activity.event }}
            </li>
        </ol>
    </nav>

    <section class="border-aq-shell-line bg-aq-base rounded-xl border p-5 shadow-sm">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start">
            <span
                class="bg-aq-accent/10 text-aq-accent-text dark:bg-aq-accent/15 grid size-12 shrink-0 place-items-center rounded-xl"
            >
                <History class="size-5" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-aq-ink truncate font-mono text-lg font-semibold tracking-tight">
                        {{ activity.event }}
                    </h2>
                    <Tag>{{ activity.log_name }}</Tag>
                </div>
                <p class="text-aq-ink-soft mt-1 text-sm">{{ activity.description }}</p>
            </div>
        </div>
        <dl class="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div v-for="fact in facts" :key="fact.label">
                <dt class="text-aq-ink-soft text-xs font-semibold tracking-wide uppercase">
                    {{ fact.label }}
                </dt>
                <dd class="text-aq-ink mt-0.5 truncate text-sm tabular-nums">{{ fact.value }}</dd>
            </div>
        </dl>
    </section>

    <section
        class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 mt-6 rounded-xl border p-5 shadow-sm"
    >
        <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="text-surface-900 dark:text-surface-0 text-base font-semibold">Properties</h2>
            <span class="text-surface-600 dark:text-surface-300 text-xs"
                >Allowlisted fields only</span
            >
        </div>
        <p
            v-if="properties.length === 0"
            class="text-surface-600 dark:text-surface-300 mt-3 text-sm"
        >
            This entry carries no additional safe properties.
        </p>
        <dl v-else class="divide-aq-shell-line mt-4 divide-y">
            <div
                v-for="[key, value] in properties"
                :key="key"
                class="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:gap-4"
            >
                <dt
                    class="text-surface-600 dark:text-surface-300 font-mono text-xs sm:w-48 sm:shrink-0"
                >
                    {{ key }}
                </dt>
                <dd class="text-surface-900 dark:text-surface-0 min-w-0 text-sm break-words">
                    {{ formatProperty(value) }}
                </dd>
            </div>
        </dl>
        <p class="text-surface-600 dark:text-surface-300 mt-4 text-xs">
            The full change set remains in the database. This screen never echoes raw properties,
            causer email addresses or internal ids.
        </p>
    </section>
</template>
