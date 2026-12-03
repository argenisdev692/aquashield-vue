<script setup lang="ts">
/**
 * The four brand assets. They save on their own endpoint, so one failed upload
 * never throws away unsaved text edits and a logo change never submits the form.
 */
import { computed, shallowRef } from 'vue';
import { Info } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import type {
    CompanyAssetKind,
    CompanyAssets,
} from '@/Modules/CompanyData/composables/useCompanyAssets';
import AssetCard from './AssetCard.vue';

const {
    assets,
    pending,
    error,
    upload,
    remove,
    canUpdate,
    disabled = false,
} = defineProps<{
    assets: CompanyAssets;
    pending: CompanyAssetKind | null;
    error: string | null;
    upload: (kind: CompanyAssetKind, file: File) => Promise<boolean>;
    remove: (kind: CompanyAssetKind) => Promise<boolean>;
    canUpdate: boolean;
    disabled?: boolean;
}>();

interface AssetDefinition {
    kind: CompanyAssetKind;
    label: string;
    description: string;
    urlKey: keyof CompanyAssets;
    previewClass: string;
}

const ASSETS: readonly AssetDefinition[] = [
    {
        kind: 'logo',
        label: 'Primary logo',
        description: 'Used on light surfaces: invoices, documents and email.',
        urlKey: 'logo_url',
        previewClass: 'bg-surface-50 dark:bg-surface-100',
    },
    {
        kind: 'logo_white',
        label: 'White logo',
        description: 'Used on the dark shell, footers and dark emails.',
        urlKey: 'logo_white_url',
        previewClass: 'bg-surface-950',
    },
    {
        kind: 'mark',
        label: 'Brand mark',
        description: 'The compact square mark for the rail, favicons and app icons.',
        urlKey: 'mark_url',
        previewClass: 'bg-surface-50 dark:bg-surface-950/60',
    },
    {
        kind: 'signature',
        label: 'Authorised signature',
        description: 'Rendered on signed certificates and completion documents.',
        urlKey: 'signature_url',
        previewClass: 'bg-surface-50 dark:bg-surface-100',
    },
];

const removeTarget = shallowRef<AssetDefinition | null>(null);
const notice = shallowRef<string | null>(null);
const busy = computed(() => pending !== null || disabled);

const askRemove = (target: AssetDefinition): void => {
    notice.value = null;
    removeTarget.value = target;
};

const confirmRemove = async (): Promise<void> => {
    const target = removeTarget.value;

    if (target !== null && !disabled && (await remove(target.kind))) {
        removeTarget.value = null;
        notice.value = `${target.label} removed.`;
    }
};
</script>

<template>
    <div class="flex flex-col gap-5">
        <div
            class="border-aq-shell-line bg-surface-50/70 text-surface-600 dark:bg-surface-950/30 dark:text-surface-300 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs"
        >
            <Info class="text-aq-accent mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p>
                Assets save immediately through their own endpoint. The text fields on the other
                tabs save with the button at the bottom of the page.
            </p>
        </div>

        <p
            v-if="error !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ error }}
        </p>
        <p class="sr-only" role="status">{{ notice }}</p>
        <p v-if="notice !== null" class="text-aq-success text-sm" aria-hidden="true">
            {{ notice }}
        </p>

        <div class="grid gap-4 lg:grid-cols-2">
            <AssetCard
                v-for="definition in ASSETS"
                :key="definition.kind"
                :kind="definition.kind"
                :label="definition.label"
                :description="definition.description"
                :url="assets[definition.urlKey]"
                :preview-class="definition.previewClass"
                :can-update="canUpdate"
                :pending="pending"
                :disabled="disabled"
                :upload="upload"
                @remove="askRemove(definition)"
            />
        </div>

        <p v-if="!canUpdate" class="text-surface-500 dark:text-surface-300 text-xs">
            Brand assets are managed by users with the Company update permission. All four current
            files are visible here.
        </p>

        <CrudDialog
            :open="removeTarget !== null"
            :title="`Remove the ${removeTarget?.label.toLowerCase() ?? 'asset'}?`"
            description="The file is deleted from storage. The rest of the company profile is not affected, and you can upload a replacement at any time."
            confirm-label="Remove file"
            cancel-label="Keep it"
            confirm-variant="destructive"
            :loading="busy"
            :error="error"
            @update:open="(next) => !next && (removeTarget = null)"
            @confirm="confirmRemove"
        />
    </div>
</template>
