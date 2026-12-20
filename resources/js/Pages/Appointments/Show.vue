<script setup lang="ts">
/**
 * The visit file and its lifecycle actions. The server owns the transition map;
 * this screen only offers what is legal from the current status.
 */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    ArrowLeft,
    CalendarClock,
    Check,
    CircleCheck,
    Mail,
    MapPin,
    Pencil,
    Phone,
    RotateCcw,
    Trash2,
    X,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import { cancelAppointmentSchema } from '@/Modules/LeadAppointment/schemas/appointment';
import {
    canCancel,
    canComplete,
    canConfirm,
    canReschedule,
    humanize,
    statusVariant,
} from './components/appointmentDisplay';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    appointment,
    canUpdate,
    canDelete,
    canRestore,
    canViewLead,
    errors = undefined,
} = defineProps<{
    appointment: Modules.LeadAppointment.Application.Dtos.AppointmentData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canViewLead: boolean;
    errors?: Record<string, string>;
}>();

const deleted = computed(() => appointment.deleted_at !== null);
const invalidate = useLeadAppointmentInvalidator();

const formatSlot = (value: string, dateStyle: 'full' | 'medium'): string =>
    formatDateTime(value, 'en-US', {
        dateStyle,
        timeStyle: 'short',
        timeZone: appointment.timezone,
    });

const acting = shallowRef(false);
const actionError = shallowRef<string | null>(null);
// While the cancel dialog is open it shows the refusal itself; the page must not repeat it.
const alert = computed(
    () =>
        actionError.value ?? (cancelOpen.value ? undefined : (errors?.status ?? errors?.starts_at)),
);

const act = (method: 'post' | 'patch', action: 'confirm' | 'complete' | 'restore'): void => {
    if (acting.value) {
        return;
    }

    acting.value = true;
    actionError.value = null;
    router[method](
        `/appointments/${appointment.uuid}/${action}`,
        {},
        {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                actionError.value = message;
            }),
            onSuccess: invalidate,
            onFinish: () => {
                acting.value = false;
            },
        },
    );
};

const cancelOpen = shallowRef(false);
const {
    form,
    errors: cancelErrors,
    submit,
    submitAttempts,
    touch,
    setField,
} = useZodForm({
    initial: { reason: '' },
    schema: cancelAppointmentSchema,
});

const setCancelOpen = (open: boolean): void => {
    if (!open) {
        form.reset();
    }

    cancelOpen.value = open;
};

const sendCancel = (): void => {
    submit(() =>
        form.post(`/appointments/${appointment.uuid}/cancel`, {
            preserveScroll: true,
            onSuccess: () => {
                setCancelOpen(false);
                invalidate();
            },
        }),
    );
};

const deleteOpen = shallowRef(false);
const deleting = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const askDelete = (): void => {
    deleteError.value = null;
    deleteOpen.value = true;
};

const confirmDelete = (): void => {
    if (deleting.value) {
        return;
    }

    deleting.value = true;
    deleteError.value = null;
    router.delete(`/appointments/${appointment.uuid}`, {
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The appointment could not be deleted. Try again.'),
        onSuccess: () => {
            deleteOpen.value = false;
            invalidate();
        },
        onFinish: () => {
            deleting.value = false;
        },
    });
};

const PANEL =
    'border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border p-4';
const TERM = 'text-surface-500 dark:text-surface-300 text-xs font-medium';
const CONTACT_LINK =
    'text-surface-700 hover:text-aq-accent-text dark:text-surface-200 flex items-center gap-2 text-sm break-all transition-colors duration-150';
const CONTACT_EMPTY = 'text-surface-500 dark:text-surface-300 flex items-center gap-2 text-sm';
</script>

<template>
    <Head :title="`${appointment.customer_name} · Appointment`" />
    <PageHeader
        :title="appointment.customer_name"
        :subtitle="`${humanize(appointment.kind)} · ${humanize(appointment.region)} · ${appointment.uuid}`"
    >
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link href="/appointments">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Appointments
                </Link>
            </Button>
            <Button
                v-if="!deleted && canUpdate && canReschedule(appointment.status)"
                as-child
                variant="outline"
                size="header"
                class="gap-2"
            >
                <Link :href="`/appointments/${appointment.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Reschedule
                </Link>
            </Button>
            <Button
                v-if="deleted && canRestore"
                variant="outline"
                size="header"
                class="gap-2"
                :disabled="acting"
                @click="act('patch', 'restore')"
            >
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </Button>
            <Button
                v-if="!deleted && canDelete"
                variant="destructive"
                size="header"
                class="gap-2"
                @click="askDelete"
            >
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div class="mt-3 flex flex-wrap items-center gap-2">
        <Tag :variant="statusVariant(appointment.status)">{{ humanize(appointment.status) }}</Tag>
        <Tag v-if="deleted" variant="destructive">Deleted</Tag>
    </div>

    <p
        v-if="alert"
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mt-4 rounded-lg border px-3 py-2 text-sm"
    >
        {{ alert }}
    </p>

    <div class="mt-6 grid gap-4 lg:grid-cols-3">
        <section :class="PANEL" class="flex flex-col gap-4 lg:col-span-2">
            <h2
                class="text-surface-900 dark:text-surface-0 flex items-center gap-2 text-sm font-semibold"
            >
                <CalendarClock class="text-aq-accent size-4" aria-hidden="true" />
                Visit
            </h2>

            <dl class="grid gap-4 sm:grid-cols-2">
                <div>
                    <dt :class="TERM">Starts</dt>
                    <dd class="text-surface-900 dark:text-surface-0 mt-0.5 text-sm tabular-nums">
                        {{ formatSlot(appointment.starts_at_local, 'full') }}
                    </dd>
                </div>
                <div>
                    <dt :class="TERM">Ends</dt>
                    <dd class="text-surface-900 dark:text-surface-0 mt-0.5 text-sm tabular-nums">
                        {{ formatSlot(appointment.ends_at_local, 'medium') }}
                    </dd>
                </div>
                <div class="sm:col-span-2">
                    <dt :class="TERM">Property</dt>
                    <dd
                        class="text-surface-700 dark:text-surface-200 mt-0.5 flex items-start gap-2 text-sm"
                    >
                        <MapPin
                            class="text-surface-400 mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        {{ appointment.address_line || 'No address on file' }}
                    </dd>
                </div>
                <div>
                    <dt :class="TERM">Timezone</dt>
                    <dd class="text-surface-700 dark:text-surface-200 mt-0.5 text-sm">
                        {{ appointment.timezone }}
                    </dd>
                </div>
                <div>
                    <dt :class="TERM">Google event</dt>
                    <dd class="text-surface-700 dark:text-surface-200 mt-0.5 text-sm">
                        {{ appointment.google_event_id ?? 'Not synced' }}
                    </dd>
                </div>
                <div v-if="appointment.previous_starts_at !== null" class="sm:col-span-2">
                    <dt :class="TERM">Previous slot</dt>
                    <dd class="text-surface-700 dark:text-surface-200 mt-0.5 text-sm tabular-nums">
                        {{ formatSlot(appointment.previous_starts_at, 'medium') }}
                    </dd>
                </div>
            </dl>

            <div>
                <h3 :class="TERM">Notes</h3>
                <p class="text-surface-700 dark:text-surface-200 mt-1 text-sm whitespace-pre-line">
                    {{ appointment.notes ?? 'No notes for this visit.' }}
                </p>
            </div>

            <p
                v-if="appointment.cancel_reason !== null"
                class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
            >
                Cancelled: {{ appointment.cancel_reason }}
            </p>
        </section>

        <div class="flex flex-col gap-4">
            <section :class="PANEL" class="flex flex-col gap-3">
                <h2 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">Contact</h2>

                <a
                    v-if="appointment.customer_phone !== null"
                    :href="`tel:${appointment.customer_phone}`"
                    :class="CONTACT_LINK"
                >
                    <Phone class="text-surface-400 size-4" aria-hidden="true" />
                    {{ appointment.customer_phone }}
                </a>
                <span v-else :class="CONTACT_EMPTY">
                    <Phone class="text-surface-400 size-4" aria-hidden="true" />
                    No phone
                </span>

                <a
                    v-if="appointment.customer_email !== null"
                    :href="`mailto:${appointment.customer_email}`"
                    :class="CONTACT_LINK"
                >
                    <Mail class="text-surface-400 size-4" aria-hidden="true" />
                    {{ appointment.customer_email }}
                </a>
                <span v-else :class="CONTACT_EMPTY">
                    <Mail class="text-surface-400 size-4" aria-hidden="true" />
                    No email
                </span>

                <Button v-if="canViewLead" as-child variant="outline" size="header" class="mt-1">
                    <Link :href="`/leads/${appointment.lead_uuid}`">Open lead</Link>
                </Button>
            </section>

            <section v-if="!deleted && canUpdate" :class="PANEL" class="flex flex-col gap-2">
                <h2 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    Lifecycle
                </h2>
                <Button
                    v-if="canConfirm(appointment.status)"
                    variant="outline"
                    size="header"
                    class="justify-start gap-2"
                    :disabled="acting"
                    @click="act('post', 'confirm')"
                >
                    <Check class="size-4" aria-hidden="true" />
                    Confirm visit
                </Button>
                <Button
                    v-if="canComplete(appointment.status)"
                    variant="outline"
                    size="header"
                    class="justify-start gap-2"
                    :disabled="acting"
                    @click="act('post', 'complete')"
                >
                    <CircleCheck class="size-4" aria-hidden="true" />
                    Mark completed
                </Button>
                <Button
                    v-if="canCancel(appointment.status)"
                    variant="outline"
                    size="header"
                    class="justify-start gap-2"
                    :disabled="acting"
                    @click="setCancelOpen(true)"
                >
                    <X class="size-4" aria-hidden="true" />
                    Cancel visit
                </Button>
            </section>
        </div>
    </div>

    <FormDialog
        :open="cancelOpen"
        title="Cancel this visit?"
        description="The customer is notified and the slot is released immediately."
        :errors="cancelErrors"
        :failure="cancelErrors.status ?? cancelErrors.starts_at ?? null"
        :processing="form.processing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :guard-dirty="false"
        submit-label="Cancel visit"
        cancel-label="Keep visit"
        destructive
        @update:open="setCancelOpen"
        @submit="sendCancel"
    >
        <TextareaField
            label="Reason"
            name="reason"
            :rows="3"
            required
            placeholder="Weather, customer request, access issue…"
            :model-value="form.reason"
            :error="cancelErrors.reason"
            @update:model-value="setField('reason', $event)"
            @blur="touch('reason')"
        />
    </FormDialog>

    <CrudDialog
        v-model:open="deleteOpen"
        title="Delete this appointment?"
        :description="`${appointment.customer_name} moves to the trash. The record can be restored from the deleted view.`"
        confirm-label="Delete appointment"
        confirm-variant="destructive"
        :loading="deleting"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The calendar slot is freed and the lead's status is not changed.
        </p>
    </CrudDialog>
</template>
