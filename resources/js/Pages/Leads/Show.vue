<script setup lang="ts">
/**
 * The lead file: identity, property, insurance, inspection, activity timeline
 * and the audited stage control.
 */
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { computed, shallowRef, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Pencil, Phone, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime, formatIsoDate } from '@/lib/date';
import { useZodForm } from '@/lib/forms';
import { humanize } from '@/lib/utils';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import {
    logActivitySchema,
    type LogActivityValues,
} from '@/Modules/LeadAppointment/schemas/activity';
import DetailField from './components/DetailField.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    lead,
    activities,
    transitions,
    canUpdate,
    canDelete,
    canRestore,
    errors = undefined,
} = defineProps<{
    lead: Modules.LeadAppointment.Application.Dtos.LeadData;
    activities: Modules.LeadAppointment.Application.Dtos.LeadActivityData[];
    transitions: Record<string, string[]>;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    errors?: Record<string, string>;
}>();

const ACTIVITY_OPTIONS = [
    { value: 'call', label: 'Call' },
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'SMS' },
    { value: 'note', label: 'Note' },
    { value: 'meeting', label: 'Meeting' },
] as const;

const invalidate = useLeadAppointmentInvalidator();
const deleted = computed(() => lead.deleted_at !== null);
const editable = computed(() => canUpdate && !deleted.value);

/* Stage */
const stage = shallowRef<string | null>(null);
const stagePending = shallowRef(false);
const stageError = shallowRef<string | null>(null);
const visibleStageError = computed(() => stageError.value ?? errors?.status ?? null);
const targets = computed(() =>
    (transitions[lead.status] ?? []).map((target) => ({ value: target, label: humanize(target) })),
);

// A choice made for the previous stage is not a choice for this one.
watch(
    () => lead.status,
    () => {
        stage.value = null;
    },
);

const moveStage = (): void => {
    if (!stage.value || stagePending.value) {
        return;
    }

    stageError.value = null;
    stagePending.value = true;

    router.post(
        `/leads/${lead.uuid}/status`,
        { status: stage.value, note: null },
        {
            preserveScroll: true,
            onSuccess: invalidate,
            ...writeFailureHandlers((message) => {
                stageError.value = message;
            }),
            onError: (next) => {
                stageError.value = next.status ?? 'That stage change is not allowed.';
            },
            onFinish: () => {
                stagePending.value = false;
            },
        },
    );
};

/* Restore and delete */
const restoring = shallowRef(false);
const restoreError = shallowRef<string | null>(null);

const restore = (): void => {
    if (restoring.value) {
        return;
    }

    restoreError.value = null;
    restoring.value = true;

    router.patch(
        `/leads/${lead.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            onSuccess: invalidate,
            ...writeFailureHandlers((message) => {
                restoreError.value = message;
            }),
            onError: (next) => {
                restoreError.value = next.lead ?? 'The lead could not be restored. Try again.';
            },
            onFinish: () => {
                restoring.value = false;
            },
        },
    );
};

const deleteOpen = shallowRef(false);
const deleting = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const askDelete = (): void => {
    deleteError.value = null;
    deleteOpen.value = true;
};

const destroy = (): void => {
    if (deleting.value) {
        return;
    }

    deleting.value = true;
    deleteError.value = null;

    router.delete(`/leads/${lead.uuid}`, {
        preserveScroll: true,
        onSuccess: () => {
            invalidate();
            deleteOpen.value = false;
        },
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }),
        onError: (next) => {
            deleteError.value = next.lead ?? 'The lead could not be deleted. Try again.';
        },
        onFinish: () => {
            deleting.value = false;
        },
    });
};

/* Activity log */
const {
    form: activity,
    errors: activityErrors,
    submit: submitActivity,
    submitAttempts: activityAttempts,
    touch: touchActivity,
    setField: setActivity,
} = useZodForm<LogActivityValues>({
    initial: { type: 'call', outcome: '', notes: '' },
    schema: logActivitySchema,
});

const setActivityType = (value: string | number | null): void =>
    setActivity('type', ACTIVITY_OPTIONS.find((option) => option.value === value)?.value ?? 'call');

const logActivity = (): void =>
    submitActivity(() =>
        activity.post(`/leads/${lead.uuid}/activities`, {
            preserveScroll: true,
            onSuccess: () => {
                activity.reset();
                invalidate();
            },
        }),
    );

/* Presentation */
const phoneHref = computed(() =>
    lead.phone === null ? null : `tel:${lead.phone.replace(/[^\d+]/g, '')}`,
);
const summary = computed(() =>
    [
        humanize(lead.status),
        `${humanize(lead.source)}${lead.source_detail === null ? '' : ` (${lead.source_detail})`}`,
        lead.owner_name === null ? null : `Owner ${lead.owner_name}`,
    ]
        .filter(Boolean)
        .join(' · '),
);
const intentToClaim = computed(() => {
    if (lead.intent_to_claim === null) {
        return 'Unknown';
    }

    return lead.intent_to_claim ? 'Yes' : 'No';
});
const attribution = computed(() =>
    Object.entries(lead.attribution ?? {}).map(([key, value]) => ({
        key,
        label: humanize(key),
        value: typeof value === 'string' || typeof value === 'number' ? String(value) : '—',
    })),
);

const card =
    'rounded-xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-800 dark:bg-surface-900';
const cardTitle = 'mb-3 text-sm font-semibold text-surface-900 dark:text-surface-0';
const linkClass =
    'text-aq-accent-text transition-colors duration-150 hover:underline motion-reduce:transition-none';
</script>

<template>
    <Head :title="`${lead.full_name} · Lead`" />
    <Link
        href="/leads"
        class="text-surface-500 hover:text-aq-accent-text dark:text-surface-300 mb-3 inline-flex items-center gap-1 text-sm transition-colors duration-150 motion-reduce:transition-none"
    >
        <ArrowLeft class="size-4" aria-hidden="true" />
        Leads
    </Link>
    <PageHeader :title="lead.full_name" :subtitle="summary">
        <template #actions>
            <Button
                v-if="deleted && canRestore"
                variant="outline"
                size="header"
                class="gap-2"
                :disabled="restoring"
                @click="restore"
            >
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </Button>
            <Button v-if="editable" as-child size="header" class="gap-2">
                <Link :href="`/leads/${lead.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit lead
                </Link>
            </Button>
            <Button
                v-if="canDelete && !deleted"
                variant="outline"
                size="header"
                class="text-aq-danger-strong gap-2"
                @click="askDelete"
            >
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div class="mt-4 flex flex-col gap-6">
        <div v-if="lead.is_emergency || lead.is_spam || deleted" class="flex flex-wrap gap-2">
            <Tag v-if="lead.is_emergency" variant="destructive">Emergency</Tag>
            <Tag v-if="lead.is_spam" variant="warning">Spam score {{ lead.spam_score }}</Tag>
            <Tag v-if="deleted" variant="destructive">Deleted</Tag>
        </div>

        <p
            v-if="restoreError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm font-medium"
        >
            {{ restoreError }}
        </p>

        <section v-if="editable" aria-label="Pipeline stage" :class="card">
            <div class="flex flex-wrap items-end gap-3">
                <div class="min-w-56 flex-1">
                    <SelectField
                        v-model="stage"
                        label="Move stage"
                        name="status"
                        :options="targets"
                        :placeholder="
                            targets.length === 0
                                ? 'No further stage changes'
                                : 'Select the next stage'
                        "
                        :disabled="targets.length === 0 || stagePending"
                    />
                </div>
                <Button size="lg" :disabled="!stage || stagePending" @click="moveStage">
                    {{ stagePending ? 'Updating…' : 'Update stage' }}
                </Button>
            </div>
            <p
                v-if="visibleStageError !== null"
                role="alert"
                class="text-aq-danger-strong mt-2 text-sm"
            >
                {{ visibleStageError }}
            </p>
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
            <section :class="card">
                <h2 :class="cardTitle">Contact</h2>
                <dl class="grid gap-3 sm:grid-cols-2">
                    <DetailField label="Email">
                        <a v-if="lead.email" :href="`mailto:${lead.email}`" :class="linkClass">
                            {{ lead.email }}
                        </a>
                        <template v-else>—</template>
                    </DetailField>
                    <DetailField label="Phone">
                        <a
                            v-if="phoneHref"
                            :href="phoneHref"
                            :class="[linkClass, 'inline-flex items-center gap-1 tabular-nums']"
                        >
                            <Phone class="size-3" aria-hidden="true" />
                            {{ lead.phone }}
                        </a>
                        <template v-else>—</template>
                    </DetailField>
                    <DetailField label="Company" :value="lead.company_name" />
                    <DetailField label="Language" :value="lead.preferred_language.toUpperCase()" />
                    <DetailField label="Property" :value="lead.address_line" />
                    <DetailField label="Region" :value="humanize(lead.region ?? '')" />
                </dl>
            </section>

            <section :class="card">
                <h2 :class="cardTitle">Inspection and insurance</h2>
                <dl class="grid gap-3 sm:grid-cols-2">
                    <DetailField
                        label="Inspection"
                        :value="
                            lead.inspection_date === null
                                ? null
                                : `${formatIsoDate(lead.inspection_date)} ${lead.inspection_time ?? ''}`
                        "
                    />
                    <DetailField
                        label="Inspection status"
                        :value="
                            lead.inspection_status === null
                                ? null
                                : humanize(lead.inspection_status)
                        "
                    />
                    <DetailField
                        label="Insurance property"
                        :value="lead.insurance_property ? 'Yes' : 'No'"
                    />
                    <DetailField label="Intent to claim" :value="intentToClaim" />
                    <DetailField label="Carrier" :value="lead.insurance_carrier" />
                    <DetailField label="Claim number" :value="lead.claim_number" />
                </dl>
            </section>
        </div>

        <div class="grid gap-4 lg:grid-cols-3">
            <section :class="[card, 'lg:col-span-2']">
                <h2 :class="cardTitle">Damage and notes</h2>
                <dl class="grid gap-3 sm:grid-cols-2">
                    <DetailField label="Damage description" :value="lead.damage_description" />
                    <DetailField label="Additional note" :value="lead.additional_note" />
                    <DetailField label="Internal notes" :value="lead.notes" />
                    <DetailField
                        label="Follow-up"
                        :value="
                            lead.follow_up_date === null ? null : formatIsoDate(lead.follow_up_date)
                        "
                    />
                </dl>

                <div v-if="lead.attribution !== null" class="mt-4">
                    <h3
                        class="text-surface-500 dark:text-surface-300 text-xs font-medium tracking-wide uppercase"
                    >
                        Attribution
                    </h3>
                    <dl class="mt-2 grid gap-2 sm:grid-cols-2">
                        <DetailField
                            v-for="entry in attribution"
                            :key="entry.key"
                            :label="entry.label"
                            :value="entry.value"
                        />
                    </dl>
                </div>
            </section>

            <section :class="card">
                <h2 :class="cardTitle">Timeline</h2>
                <p
                    v-if="activities.length === 0"
                    class="text-surface-500 dark:text-surface-300 py-4 text-sm"
                >
                    No activity logged yet.
                </p>
                <ol v-else class="flex flex-col gap-3">
                    <li v-for="entry in activities" :key="entry.uuid" class="flex gap-2">
                        <span
                            aria-hidden="true"
                            class="bg-aq-accent mt-1.5 size-2 shrink-0 rounded-full"
                        />
                        <div class="min-w-0">
                            <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                                {{ humanize(entry.type)
                                }}{{ entry.outcome === null ? '' : ` · ${entry.outcome}` }}
                            </p>
                            <p
                                v-if="entry.notes !== null"
                                class="text-surface-600 dark:text-surface-300 text-sm whitespace-pre-line"
                            >
                                {{ entry.notes }}
                            </p>
                            <p class="text-surface-500 dark:text-surface-300 mt-0.5 text-xs">
                                {{ formatDateTime(entry.occurred_at)
                                }}{{ entry.actor_name === null ? '' : ` · ${entry.actor_name}` }}
                            </p>
                        </div>
                    </li>
                </ol>
            </section>
        </div>

        <section v-if="editable" :class="card">
            <h2 :class="cardTitle">Log activity</h2>

            <FormErrorSummary :errors="activityErrors" :submit-attempts="activityAttempts" />

            <form class="grid gap-3 sm:grid-cols-3" novalidate @submit.prevent="logActivity">
                <SelectField
                    label="Type"
                    name="type"
                    :options="ACTIVITY_OPTIONS"
                    :model-value="activity.type"
                    :error="activityErrors.type"
                    @update:model-value="setActivityType"
                    @blur="touchActivity('type')"
                />
                <TextField
                    label="Outcome"
                    name="outcome"
                    :model-value="activity.outcome"
                    :error="activityErrors.outcome"
                    placeholder="Left voicemail"
                    :maxlength="255"
                    @update:model-value="setActivity('outcome', $event)"
                    @blur="touchActivity('outcome')"
                />
                <TextareaField
                    label="Notes"
                    name="notes"
                    :model-value="activity.notes"
                    :error="activityErrors.notes"
                    :rows="2"
                    @update:model-value="setActivity('notes', $event)"
                    @blur="touchActivity('notes')"
                />
                <div class="flex items-end sm:col-span-3">
                    <Button type="submit" size="lg" :disabled="activity.processing">
                        Add to timeline
                    </Button>
                </div>
            </form>
        </section>

        <p class="text-surface-500 dark:text-surface-300 text-xs">
            Created {{ formatDateTime(lead.created_at)
            }}{{
                lead.last_contacted_at === null
                    ? ''
                    : ` · Last contact ${formatDateTime(lead.last_contacted_at)}`
            }}
        </p>
    </div>

    <CrudDialog
        v-model:open="deleteOpen"
        title="Delete this lead?"
        :description="`${lead.full_name} moves to the trash. The record can be restored from the list filters; the name and contact details stay in the audit trail.`"
        :confirm-label="deleting ? 'Deleting…' : 'Delete lead'"
        confirm-variant="destructive"
        :loading="deleting"
        :error="deleteError"
        @confirm="destroy"
    />
</template>
