<script setup lang="ts">
/** The three steps of an existing sheet: property photos, areas, review. */
import { computed, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import {
    ArrowLeft,
    ArrowRight,
    Camera,
    ClipboardCheck,
    Download,
    House,
    Ruler,
    Trash2,
} from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { useUnsavedChangesWarning } from '@/lib/forms';
import { useScopeSheetPdf, type ScopeSheetWrites } from '../composables/useScopeSheet';
import {
    OUTLINE_ACCENT,
    SCOPE_SHEET_STEPS,
    scopeSheetUrl,
    SOFT_TAG,
    type Option,
} from '../definitions';
import ClaimSection from './ClaimSection.vue';
import ClaimStepper from './ClaimStepper.vue';
import ScopeSheetAlbum from './ScopeSheetAlbum.vue';
import ScopeSheetAreas from './ScopeSheetAreas.vue';

const DESCRIPTION_MAX = 255;
const DELETE = 'delete';
const DESCRIPTION = 'description';

/* Two roots (content and dialog). */
defineOptions({ inheritAttrs: false });

const { page, sheet, zoneOptions, canUpdate, canDelete, writes } = defineProps<{
    page: Modules.ScopeSheets.Data.ScopeSheetPageData;
    sheet: Modules.ScopeSheets.Data.ScopeSheetData;
    zoneOptions: Option[];
    canUpdate: boolean;
    canDelete: boolean;
    writes: ScopeSheetWrites;
}>();

const MUTED = 'text-surface-600 dark:text-surface-300';
const last = SCOPE_SHEET_STEPS.length - 1;

const { busy, failure } = writes;
const current = shallowRef(0);
// A sheet that already has areas has been through the steps.
const reached = shallowRef(sheet.zones.length > 0 ? last : 0);
const deleting = shallowRef(false);
const draft = shallowRef<string | null>(null);
const pdf = useScopeSheetPdf(page.claim_uuid, () => sheet.pdf_current);
const { pending: pdfPending, failure: pdfFailure, waiting, progress } = pdf;

const description = computed(() => draft.value ?? sheet.description ?? '');
const dirty = computed(() => description.value !== (sheet.description ?? ''));
const presentation = scopeSheetUrl(page.claim_uuid, '/presentation-photos');
const areaPhotos = computed(() => sheet.zones.reduce((sum, area) => sum + area.photos.length, 0));
const totals = computed(() => [
    { label: 'Front photos', value: sheet.front_house_photos.length },
    { label: 'House number', value: sheet.house_number_photos.length },
    { label: 'Affected areas', value: sheet.zones.length },
    { label: 'Area photos', value: areaPhotos.value },
]);

useUnsavedChangesWarning(dirty);

const open = (index: number): void => {
    current.value = index;
    reached.value = Math.max(reached.value, index);
};

const saveDescription = (): void => {
    writes.run(
        DESCRIPTION,
        (options) =>
            router.patch(
                scopeSheetUrl(page.claim_uuid),
                { description: description.value },
                options,
            ),
        () => {
            draft.value = null;
        },
    );
};

const deleteSheet = (): void => {
    deleting.value = false;
    writes.run(DELETE, (options) => router.delete(scopeSheetUrl(page.claim_uuid), options));
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <Card>
            <CardContent class="flex flex-wrap items-center gap-4">
                <div class="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <h2 class="text-xl font-bold wrap-anywhere">
                        Claim #{{ page.claim_reference }}
                    </h2>
                    <p class="text-sm font-semibold wrap-anywhere">{{ page.claimant_name }}</p>
                    <p :class="['text-sm wrap-anywhere', MUTED]">{{ page.address }}</p>
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                        <Tag v-if="sheet.registered_at === null" :class="SOFT_TAG">Draft</Tag>
                        <Tag v-else-if="sheet.pdf_current" :class="SOFT_TAG">
                            Registered {{ formatDateTime(sheet.registered_at) }}
                        </Tag>
                        <Tag v-else variant="destructive" class="tracking-normal normal-case">
                            Changes not in the PDF
                        </Tag>
                        <span :class="['text-xs', MUTED]">Started by {{ sheet.created_by }}</span>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Button
                        v-if="sheet.registered_at !== null"
                        type="button"
                        variant="outline"
                        :class="OUTLINE_ACCENT"
                        :disabled="pdfPending"
                        @click="pdf.download"
                    >
                        <Download class="size-4" aria-hidden="true" />
                        Download PDF
                    </Button>
                    <Button v-if="canDelete" type="button" variant="ghost" @click="deleting = true">
                        <Trash2 class="text-aq-danger-strong size-4" aria-hidden="true" />
                        Delete
                    </Button>
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardContent>
                <ClaimStepper
                    :steps="SCOPE_SHEET_STEPS"
                    label="Scope sheet steps"
                    :current="current"
                    :reached="canUpdate ? reached : last"
                    @select="open"
                />
            </CardContent>
        </Card>

        <FormAlert
            :message="pdfFailure ?? (failure?.section === DELETE ? failure.message : null)"
        />
        <!-- Kept in the page while empty, so that its first message is announced. -->
        <p role="status" :class="progress === '' ? 'sr-only' : ['text-sm', MUTED]">
            {{ progress }}
        </p>

        <div v-show="current === 0" class="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <ClaimSection
                :icon="House"
                title="Front of the house"
                description="The first photo is the cover of the PDF."
                fill
            >
                <ScopeSheetAlbum
                    name="Front of the house"
                    :photos="sheet.front_house_photos"
                    :max="page.max_front_house_photos"
                    :batch="page.max_upload_batch"
                    :url="`${presentation}/front_house`"
                    :writes="writes"
                    :can-edit="canUpdate"
                />
            </ClaimSection>
            <ClaimSection
                :icon="Camera"
                title="House number"
                description="One photo that shows the address."
                fill
            >
                <ScopeSheetAlbum
                    name="House number"
                    :photos="sheet.house_number_photos"
                    :max="page.max_house_number_photos"
                    :batch="page.max_upload_batch"
                    :url="`${presentation}/house_number`"
                    :writes="writes"
                    :can-edit="canUpdate"
                />
            </ClaimSection>
        </div>

        <ScopeSheetAreas
            v-show="current === 1"
            :page="page"
            :zones="sheet.zones"
            :zone-options="zoneOptions"
            :writes="writes"
            :can-edit="canUpdate"
        />

        <ClaimSection v-show="current === last" :icon="Ruler" title="Review">
            <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div
                    v-for="total in totals"
                    :key="total.label"
                    class="border-aq-content-line flex flex-col-reverse rounded-lg border p-3"
                >
                    <dt :class="['text-xs', MUTED]">{{ total.label }}</dt>
                    <dd class="text-2xl font-bold">{{ total.value }}</dd>
                </div>
            </dl>
            <ol
                v-if="sheet.zones.length > 0"
                class="divide-aq-content-line flex flex-col divide-y text-sm"
            >
                <li
                    v-for="area in sheet.zones"
                    :key="area.uuid"
                    class="flex justify-between gap-3 py-2"
                >
                    <span class="font-semibold">{{ area.position }}. {{ area.zone_name }}</span>
                    <span :class="MUTED">
                        {{ area.photos.length }}
                        {{ area.photos.length === 1 ? 'photo' : 'photos' }}
                        {{ area.notes === null ? '' : ' · notes' }}
                    </span>
                </li>
            </ol>
            <p v-if="sheet.front_house_photos.length === 0" :class="['text-sm', MUTED]">
                Without a front photo the PDF has no cover picture.
            </p>
            <template v-if="canUpdate">
                <FormAlert :message="failure?.section === DESCRIPTION ? failure.message : null" />
                <TextareaField
                    label="Description"
                    name="description"
                    :model-value="description"
                    :rows="3"
                    :maxlength="DESCRIPTION_MAX"
                    @update:model-value="(value) => (draft = value)"
                />
                <div class="flex flex-wrap gap-2">
                    <Button
                        v-if="dirty"
                        type="button"
                        variant="outline"
                        :class="OUTLINE_ACCENT"
                        :disabled="busy !== null"
                        @click="saveDescription"
                    >
                        Save description
                    </Button>
                    <Button
                        type="button"
                        :disabled="
                            sheet.zones.length === 0 ||
                            dirty ||
                            busy !== null ||
                            pdfPending ||
                            waiting
                        "
                        @click="pdf.register"
                    >
                        <ClipboardCheck class="size-4" aria-hidden="true" />
                        {{
                            sheet.registered_at === null ? 'Register scope sheet' : 'Register again'
                        }}
                    </Button>
                    <Button
                        v-if="sheet.registered_at !== null"
                        type="button"
                        variant="outline"
                        :class="OUTLINE_ACCENT"
                        :disabled="pdfPending"
                        @click="pdf.download"
                    >
                        <Download class="size-4" aria-hidden="true" />
                        Download PDF
                    </Button>
                </div>
                <p v-if="sheet.zones.length === 0" :class="['text-sm', MUTED]">
                    Add at least one affected area to register.
                </p>
            </template>
        </ClaimSection>

        <div class="border-aq-content-line flex justify-between gap-2 border-t pt-4">
            <Button
                type="button"
                variant="outline"
                size="lg"
                :class="OUTLINE_ACCENT"
                :disabled="current === 0"
                @click="open(current - 1)"
            >
                <ArrowLeft class="size-4" aria-hidden="true" />
                Back
            </Button>
            <Button v-if="current !== last" type="button" size="lg" @click="open(current + 1)">
                Continue
                <ArrowRight class="size-4" aria-hidden="true" />
            </Button>
        </div>
    </div>

    <CrudDialog
        v-model:open="deleting"
        title="Delete scope sheet?"
        description="Its photos, areas and PDF are deleted for good."
        confirm-label="Delete"
        confirm-variant="destructive"
        :confirm-disabled="busy !== null"
        @confirm="deleteSheet"
    >
        <p :class="['text-sm', MUTED]">Claim #{{ page.claim_reference }}</p>
    </CrudDialog>
</template>
