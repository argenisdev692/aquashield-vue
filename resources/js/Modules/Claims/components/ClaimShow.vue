<script setup lang="ts">
/**
 * One claim: the summary band, its tabs, the four information cards, the quick
 * actions and the progress line. Money, activity and notes have their place
 * already and say "Coming soon" until the backend records them.
 */
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import { Link } from '@inertiajs/vue3';
import {
    Calculator,
    Camera,
    Download,
    Droplet,
    Eye,
    FileText,
    House,
    Mail,
    Pencil,
    Phone,
    ReceiptText,
    RotateCcw,
    Ruler,
    ShieldCheck,
    Trash2,
    UserRound,
    Zap,
} from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import NotSet from '@/Components/NotSet.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent } from '@/Components/ui/card';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/Components/ui/tabs';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { formatPhoneDisplay } from '@/lib/phone';
import { useRecordActions } from '@/lib/record-actions';
import { cn } from '@/lib/utils';
import { estimateUrl } from '@/Modules/Estimates/definitions';
import { invoiceUrl } from '@/Modules/Invoices/definitions';
import { useClaimDocuments } from '../composables/useClaimDocuments';
import {
    CLAIMS,
    claimUrl,
    day,
    OUTLINE_ACCENT,
    scopeSheetUrl,
    SIGNER_ROLES,
    type ClaimDetail,
} from '../definitions';
import AgreementAction from './AgreementAction.vue';
import ClaimIcon from './ClaimIcon.vue';
import ClaimPicker from './ClaimPicker.vue';
import ClaimProgress from './ClaimProgress.vue';
import ClaimSection from './ClaimSection.vue';
import DamagePhotos from './DamagePhotos.vue';
import DetailLine from './DetailLine.vue';
import StatusBadge from './StatusBadge.vue';

/* Two roots (content and dialog). */
defineOptions({ inheritAttrs: false });

const {
    claim,
    canUpdate,
    canDelete,
    canRestore,
    canAssignPublicAdjuster,
    canViewScopeSheet = false,
    propertyPhotoUrl = null,
    scopeSheetPhotos = [],
    scopeSheetRegisteredAt = null,
    estimateCount = null,
    latestEstimateUuid = null,
    estimateApproved = false,
    canCreateEstimate = false,
    estimateReady = false,
    invoiceCount = null,
    latestInvoiceUuid = null,
    invoiceIssued = false,
    canCreateInvoice = false,
    invoiceReady = false,
} = defineProps<{
    claim: ClaimDetail;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    /** Claim managers: also who may ask for a missing agreement. */
    canAssignPublicAdjuster: boolean;
    /** Whether this person opens the claim's scope sheet. */
    canViewScopeSheet?: boolean;
    /** The scope sheet's photo of the front of the house. */
    propertyPhotoUrl?: string | null;
    /** The photos of its affected areas, in the order of the areas. */
    scopeSheetPhotos?: readonly string[];
    /** When its PDF was written; null before the sheet is registered. */
    scopeSheetRegisteredAt?: string | null;
    /** How many estimates the claim has; null when this person may not list them. */
    estimateCount?: number | null;
    latestEstimateUuid?: string | null;
    /** Whether one of them is approved. */
    estimateApproved?: boolean;
    canCreateEstimate?: boolean;
    /** The scope sheet is registered, so an estimate may be created. */
    estimateReady?: boolean;
    /** How many invoices the claim has; null when this person may not list them. */
    invoiceCount?: number | null;
    latestInvoiceUuid?: string | null;
    /** Whether one of them was sent or paid. */
    invoiceIssued?: boolean;
    canCreateInvoice?: boolean;
    /** An estimate is approved, so it may be invoiced. */
    invoiceReady?: boolean;
}>();

const MUTED = 'text-surface-600 dark:text-surface-300';
const CONTACT =
    'flex items-center gap-2 rounded-sm transition-colors duration-150 hover:text-aq-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-focus motion-reduce:transition-none';

/** Filled pills instead of the underline strip; the selected one is the primary action blue. */
const PILL =
    'mb-0 rounded-xl border border-aq-content-line bg-surface-100 py-2.5 text-surface-900 aria-selected:border-transparent aria-selected:bg-aq-action aria-selected:text-aq-action-ink dark:bg-surface-800 dark:text-surface-200 dark:aria-selected:bg-aq-action dark:aria-selected:text-aq-action-ink';

/** Figures the backend does not record yet. */
const MONEY = ['Estimate amount', 'Invoiced', 'Balance'] as const;

const LATER_TABS = [
    { value: 'activity', label: 'Activity log' },
    { value: 'notes', label: 'Notes' },
] as const;

const summary = computed(() => claim.summary);
const documents = useClaimDocuments(claim.summary.uuid, () => ({
    agreement: claim.agreement_ready,
    'public-adjuster': claim.public_adjuster?.document_ready ?? false,
}));
const {
    pending: documentPending,
    failure: documentFailure,
    progress: documentProgress,
    waitingFor,
} = documents;

const {
    writing,
    writeError,
    pendingDelete,
    deletePending,
    deleteError,
    askDelete,
    cancelDelete,
    confirmDelete,
    restore,
} = useRecordActions('/claims', CLAIMS.singular);

// Delete and Restore take their own button away: focus lands on the claim's name.
const heading = useTemplateRef<HTMLElement>('heading');
const restoreAndFocus = (): void => {
    heading.value?.focus();
    restore(summary.value.uuid);
};

// A delete that worked leaves no button to go back to.
const focusAfterDialog = (): HTMLElement | null => (canDelete ? null : heading.value);

const tab = shallowRef('overview');
const adjuster = shallowRef<string | null>(null);

const assignAdjuster = (): void => {
    if (adjuster.value !== null) {
        documents.assignAdjuster(adjuster.value);
    }
};

const roleName = (role: string | null): string =>
    SIGNER_ROLES.find((signer) => signer.value === role)?.label ?? 'Owner';

const scopeSheetLink = computed(() =>
    canViewScopeSheet ? scopeSheetUrl(summary.value.uuid) : null,
);
const estimateHintId = useId();
const invoiceHintId = useId();

/** One record opens directly; several open the list of this claim. */
const recordsLink = (
    urlOf: (uuid?: string, tail?: string) => string,
    count: number | null,
    latest: string | null,
): string | null => {
    if (count === null || count === 0) {
        return null;
    }

    return count === 1 && latest !== null
        ? urlOf(latest)
        : urlOf(undefined, `?filter[claim]=${summary.value.uuid}`);
};
const estimatesLink = computed(() => recordsLink(estimateUrl, estimateCount, latestEstimateUuid));
const invoicesLink = computed(() => recordsLink(invoiceUrl, invoiceCount, latestInvoiceUuid));

const others = computed(() => claim.signers.filter((signer) => !signer.is_claimant));
const notes = computed(() =>
    [
        { label: 'Description of loss', text: claim.description_of_loss },
        { label: 'Damage description', text: claim.damage_description },
        { label: 'Scope of work', text: claim.scope_of_work },
    ].filter((note) => note.text !== null && note.text !== ''),
);

const agreement = computed(() => ({
    ready: claim.agreement_ready,
    canRequest: canAssignPublicAdjuster,
    busy: documentPending.value,
    preparing: waitingFor.value === 'agreement',
}));
</script>

<template>
    <div class="mt-6 flex flex-col gap-4">
        <Card>
            <CardContent class="flex flex-wrap items-center gap-6">
                <span
                    aria-hidden="true"
                    class="bg-aq-accent/15 text-aq-accent-text dark:text-surface-0 relative grid size-24 shrink-0 place-items-center rounded-full"
                >
                    <ClaimIcon :icon="House" class="size-12" />
                    <Droplet
                        class="fill-aq-accent-deep stroke-aq-card dark:fill-aq-accent absolute right-5 bottom-5 size-6"
                    />
                </span>
                <div class="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                    <h2
                        ref="heading"
                        tabindex="-1"
                        class="text-surface-900 focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm text-2xl font-bold wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    >
                        Claim #{{ summary.claim_internal_id }}
                    </h2>
                    <div class="flex flex-wrap gap-2">
                        <StatusBadge
                            :label="summary.claim_status.label"
                            :color="summary.claim_status_color"
                        />
                        <Tag
                            v-if="summary.deleted_at !== null"
                            variant="destructive"
                            class="tracking-normal normal-case"
                        >
                            Deleted
                        </Tag>
                    </div>
                    <p :class="['text-xs', MUTED]">
                        Submitted: {{ formatDateTime(summary.created_at) || '—' }} · Last updated:
                        {{ formatDateTime(summary.updated_at) || '—' }}
                    </p>
                </div>
                <dl
                    class="divide-aq-content-line grid w-full grid-cols-3 divide-x text-center xl:w-auto"
                >
                    <div v-for="label in MONEY" :key="label" class="flex flex-col-reverse px-6">
                        <dt :class="['text-xs', MUTED]">{{ label }}</dt>
                        <dd class="text-surface-900 dark:text-surface-0 text-xl font-bold">
                            <span aria-hidden="true">—</span>
                            <span class="sr-only">Coming soon</span>
                        </dd>
                    </div>
                </dl>
            </CardContent>
        </Card>

        <FormAlert :message="writeError ?? documentFailure" />
        <!-- Kept in the page while empty, so that its first message is announced. -->
        <p role="status" :class="documentProgress === '' ? 'sr-only' : ['text-sm', MUTED]">
            {{ documentProgress }}
        </p>

        <Tabs v-model="tab" class="gap-4">
            <TabsList aria-label="Claim sections" class="gap-1.5 border-b-0">
                <TabsTab value="overview" :class="PILL">Overview</TabsTab>
                <TabsTab value="documents" :class="PILL">Documents</TabsTab>
                <TabsTab value="photos" :class="PILL">Photos</TabsTab>
                <TabsTab
                    v-for="later in LATER_TABS"
                    :key="later.value"
                    :value="later.value"
                    :class="PILL"
                >
                    {{ later.label }}
                </TabsTab>
            </TabsList>

            <TabsPanel value="overview" :padded="false" class="gap-4">
                <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <ClaimSection :icon="UserRound" title="Customer" fill>
                        <div class="flex flex-col gap-2 text-sm">
                            <p class="font-bold wrap-anywhere">
                                <template v-if="summary.customer">
                                    {{ summary.customer.label }}
                                </template>
                                <NotSet v-else />
                            </p>
                            <a
                                v-if="claim.customer_email"
                                :href="`mailto:${claim.customer_email}`"
                                :class="CONTACT"
                            >
                                <ClaimIcon :icon="Mail" class="size-4 shrink-0" />
                                <span class="min-w-0 wrap-anywhere">{{
                                    claim.customer_email
                                }}</span>
                            </a>
                            <a
                                v-if="claim.customer_cell_phone"
                                :href="`tel:${claim.customer_cell_phone}`"
                                :class="CONTACT"
                            >
                                <ClaimIcon :icon="Phone" class="size-4 shrink-0" />
                                {{ formatPhoneDisplay(claim.customer_cell_phone, 'US') }}
                            </a>
                            <DetailLine
                                v-for="signer in others"
                                :key="signer.customer_uuid"
                                :label="roleName(signer.role)"
                                :value="signer.name"
                            />
                        </div>
                    </ClaimSection>

                    <ClaimSection :icon="House" title="Property" fill>
                        <div class="flex flex-1 flex-col gap-2">
                            <p class="text-sm font-semibold wrap-anywhere">
                                {{ summary.property.label }}
                            </p>
                            <!-- Fills what the row leaves, so it never makes the card taller. -->
                            <div class="relative min-h-24 flex-1">
                                <img
                                    :src="propertyPhotoUrl ?? '/img/house.webp'"
                                    :alt="propertyPhotoUrl === null ? '' : 'Front of the property'"
                                    width="480"
                                    height="300"
                                    :class="
                                        cn(
                                            'absolute inset-0 size-full rounded-lg object-cover',
                                            propertyPhotoUrl === null &&
                                                'dark:opacity-75 dark:brightness-75',
                                        )
                                    "
                                />
                            </div>
                        </div>
                    </ClaimSection>

                    <ClaimSection :icon="ShieldCheck" title="Insurance" fill>
                        <div class="flex flex-col gap-1.5">
                            <p class="text-sm font-bold wrap-anywhere">
                                <template v-if="summary.insurance_company">
                                    {{ summary.insurance_company.label }}
                                </template>
                                <NotSet v-else />
                            </p>
                            <DetailLine label="Policy #" :value="summary.policy_number" />
                            <DetailLine label="Claim #" :value="summary.claim_number" />
                            <DetailLine label="Adjuster" :value="claim.public_adjuster?.name" />
                        </div>
                    </ClaimSection>

                    <ClaimSection :icon="FileText" title="Claim details" fill>
                        <div class="flex flex-col gap-1.5">
                            <DetailLine label="Type" :value="summary.type_damage.label" />
                            <DetailLine label="Loss date" :value="day(summary.date_of_loss)" />
                            <DetailLine
                                label="Cause"
                                :value="claim.causes_of_loss.map((cause) => cause.label).join(', ')"
                            />
                            <DetailLine label="Claim date" :value="day(claim.claim_date)" />
                        </div>
                    </ClaimSection>
                </div>

                <ClaimSection :icon="Droplet" title="More details">
                    <div class="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                        <DetailLine label="Work date" :value="day(claim.work_date)" />
                        <DetailLine label="Floors" :value="claim.number_of_floors?.toString()" />
                        <DetailLine label="Referred by" :value="summary.referred_by.label" />
                        <DetailLine label="Public company" :value="claim.public_company?.label" />
                        <DetailLine label="Mortgage" :value="claim.mortgage_company?.label" />
                        <DetailLine
                            label="Alliances"
                            :value="
                                claim.alliances.map((row) => row.alliance_company.label).join(', ')
                            "
                        />
                    </div>
                    <dl v-if="notes.length > 0" class="grid gap-4 md:grid-cols-3">
                        <div v-for="note in notes" :key="note.label">
                            <dt :class="['text-xs', MUTED]">{{ note.label }}</dt>
                            <dd class="text-sm font-semibold wrap-anywhere whitespace-pre-line">
                                {{ note.text }}
                            </dd>
                        </div>
                    </dl>
                </ClaimSection>

                <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <ClaimSection
                        :icon="Camera"
                        title="Claim photos"
                        :description="
                            scopeSheetPhotos.length === 0
                                ? 'Taken with the scope sheet.'
                                : undefined
                        "
                        fill
                    >
                        <div
                            v-if="scopeSheetPhotos.length === 0"
                            class="grid grid-cols-2 gap-3 sm:grid-cols-4"
                            aria-hidden="true"
                        >
                            <span
                                v-for="slot in 4"
                                :key="slot"
                                class="border-aq-content-line text-surface-500 dark:text-surface-300 grid aspect-[3/2] place-items-center rounded-lg border border-dashed"
                            >
                                <Camera class="size-6" />
                            </span>
                        </div>
                        <DamagePhotos v-else :photos="scopeSheetPhotos.slice(0, 4)" />
                    </ClaimSection>

                    <ClaimSection :icon="Zap" title="Quick actions" fill>
                        <div class="flex flex-col gap-2">
                            <Button
                                v-if="scopeSheetLink"
                                as-child
                                variant="outline"
                                :class="OUTLINE_ACCENT"
                            >
                                <Link :href="scopeSheetLink">
                                    <Ruler class="size-4" aria-hidden="true" />
                                    Scope sheet
                                </Link>
                            </Button>
                            <Button v-if="estimatesLink" as-child>
                                <Link :href="estimatesLink">
                                    <Eye class="size-4" aria-hidden="true" />
                                    {{
                                        estimateCount === 1
                                            ? 'View estimate'
                                            : `View estimates (${estimateCount})`
                                    }}
                                </Link>
                            </Button>
                            <Button
                                v-if="canCreateEstimate && estimateReady"
                                as-child
                                :variant="estimatesLink === null ? 'default' : 'outline'"
                                :class="estimatesLink === null ? undefined : OUTLINE_ACCENT"
                            >
                                <Link
                                    :href="estimateUrl(undefined, `/create?claim=${summary.uuid}`)"
                                >
                                    <Calculator class="size-4" aria-hidden="true" />
                                    {{
                                        estimatesLink === null
                                            ? 'Generate estimate'
                                            : 'New estimate'
                                    }}
                                </Link>
                            </Button>
                            <div v-else-if="canCreateEstimate" class="flex flex-col gap-1">
                                <Button
                                    disabled
                                    :aria-describedby="estimateHintId"
                                    class="bg-surface-200 text-surface-600 dark:bg-surface-800 dark:text-surface-300 disabled:opacity-100"
                                >
                                    <Calculator class="size-4" aria-hidden="true" />
                                    Generate estimate
                                </Button>
                                <p :id="estimateHintId" :class="['text-xs', MUTED]">
                                    Register the scope sheet to generate the estimate.
                                </p>
                            </div>
                            <Button v-if="invoicesLink" as-child>
                                <Link :href="invoicesLink">
                                    <Eye class="size-4" aria-hidden="true" />
                                    {{
                                        invoiceCount === 1
                                            ? 'View invoice'
                                            : `View invoices (${invoiceCount})`
                                    }}
                                </Link>
                            </Button>
                            <Button
                                v-if="canCreateInvoice && invoiceReady"
                                as-child
                                :variant="invoicesLink === null ? 'default' : 'outline'"
                                :class="invoicesLink === null ? undefined : OUTLINE_ACCENT"
                            >
                                <Link
                                    :href="invoiceUrl(undefined, `/create?claim=${summary.uuid}`)"
                                >
                                    <ReceiptText class="size-4" aria-hidden="true" />
                                    {{ invoicesLink === null ? 'Generate invoice' : 'New invoice' }}
                                </Link>
                            </Button>
                            <div v-else-if="canCreateInvoice" class="flex flex-col gap-1">
                                <Button
                                    disabled
                                    :aria-describedby="invoiceHintId"
                                    class="bg-surface-200 text-surface-600 dark:bg-surface-800 dark:text-surface-300 disabled:opacity-100"
                                >
                                    <ReceiptText class="size-4" aria-hidden="true" />
                                    Generate invoice
                                </Button>
                                <p :id="invoiceHintId" :class="['text-xs', MUTED]">
                                    Approve an estimate to generate the invoice.
                                </p>
                            </div>
                            <AgreementAction
                                v-bind="agreement"
                                @download="documents.download('agreement')"
                                @request="documents.requestAgreement"
                            />
                            <Button
                                v-if="canUpdate"
                                as-child
                                variant="outline"
                                :class="OUTLINE_ACCENT"
                            >
                                <Link :href="claimUrl(summary.uuid, '/edit')">
                                    <Pencil class="size-4" aria-hidden="true" />
                                    Edit claim
                                </Link>
                            </Button>
                            <Button
                                v-if="canRestore"
                                type="button"
                                variant="outline"
                                :class="OUTLINE_ACCENT"
                                :disabled="writing"
                                @click="restoreAndFocus"
                            >
                                <RotateCcw class="size-4" aria-hidden="true" />
                                Restore claim
                            </Button>
                            <Button
                                v-if="canDelete"
                                type="button"
                                variant="ghost"
                                @click="
                                    askDelete({
                                        uuid: summary.uuid,
                                        name: summary.claim_internal_id,
                                    })
                                "
                            >
                                <Trash2 class="text-aq-danger-strong size-4" aria-hidden="true" />
                                Delete claim
                            </Button>
                        </div>
                    </ClaimSection>
                </div>

                <ClaimProgress
                    :agreement-ready="claim.agreement_ready"
                    :scope-sheet-registered-at="scopeSheetRegisteredAt"
                    :estimate-count="estimateCount"
                    :estimate-approved="estimateApproved"
                    :invoice-count="invoiceCount"
                    :invoice-issued="invoiceIssued"
                />
            </TabsPanel>

            <TabsPanel value="documents" :padded="false">
                <ClaimSection :icon="Download" title="Documents">
                    <div class="flex flex-wrap items-center gap-3">
                        <span class="text-sm font-medium">Agreement</span>
                        <AgreementAction
                            v-bind="agreement"
                            @download="documents.download('agreement')"
                            @request="documents.requestAgreement"
                        />
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <span class="text-sm font-medium">
                            Public adjuster: {{ claim.public_adjuster?.name ?? 'none' }}
                        </span>
                        <Button
                            v-if="claim.public_adjuster?.document_ready"
                            type="button"
                            variant="outline"
                            :class="OUTLINE_ACCENT"
                            :disabled="documentPending"
                            @click="documents.download('public-adjuster')"
                        >
                            <Download class="size-4" aria-hidden="true" />
                            Download adjuster document
                        </Button>
                    </div>
                    <div v-if="canAssignPublicAdjuster" class="flex flex-wrap items-end gap-2">
                        <div class="w-full sm:w-72">
                            <ClaimPicker
                                v-model="adjuster"
                                type="public-adjusters"
                                name="public_adjuster_uuid"
                                label="Assign a public adjuster"
                                placeholder="Choose an adjuster"
                                empty-text="No adjusters found."
                            />
                        </div>
                        <Button
                            type="button"
                            :disabled="adjuster === null || documentPending"
                            @click="assignAdjuster"
                        >
                            Assign
                        </Button>
                    </div>
                </ClaimSection>
            </TabsPanel>

            <TabsPanel value="photos" :padded="false">
                <ClaimSection
                    :icon="Camera"
                    title="Photos"
                    :description="
                        scopeSheetPhotos.length === 0
                            ? 'No area photos yet. They come from the scope sheet.'
                            : 'From the affected areas of the scope sheet.'
                    "
                >
                    <template v-if="scopeSheetLink" #action>
                        <Button as-child variant="outline" :class="OUTLINE_ACCENT">
                            <Link :href="scopeSheetLink">Open scope sheet</Link>
                        </Button>
                    </template>
                    <DamagePhotos v-if="scopeSheetPhotos.length > 0" :photos="scopeSheetPhotos" />
                </ClaimSection>
            </TabsPanel>

            <TabsPanel
                v-for="later in LATER_TABS"
                :key="later.value"
                :value="later.value"
                :padded="false"
            >
                <Card>
                    <CardContent class="py-10 text-center">
                        <h2 class="text-lg font-bold">{{ later.label }}</h2>
                        <p :class="['text-sm', MUTED]">Coming soon.</p>
                    </CardContent>
                </Card>
            </TabsPanel>
        </Tabs>
    </div>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete claim?"
        description="The claim is soft-deleted and can be restored later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        :final-focus="focusAfterDialog"
        @update:open="(open) => !open && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p :class="['text-sm', MUTED]">{{ pendingDelete?.name }}</p>
    </CrudDialog>
</template>
