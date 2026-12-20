<script setup lang="ts">
/**
 * The scope sheet of one claim: property photos, affected areas, then review and
 * register. Each change is saved as it is made, so an inspector can leave and
 * come back; registering prints the PDF of what the sheet holds.
 */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import ScopeSheetEditor from '@/Modules/Claims/components/ScopeSheetEditor.vue';
import ScopeSheetStart from '@/Modules/Claims/components/ScopeSheetStart.vue';
import { useScopeSheetWrites } from '@/Modules/Claims/composables/useScopeSheet';
import { claimUrl, OUTLINE_ACCENT, type Option } from '@/Modules/Claims/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { page, sheet, zoneOptions, canCreate, canUpdate, canDelete } = defineProps<{
    page: Modules.ScopeSheets.Data.ScopeSheetPageData;
    sheet: Modules.ScopeSheets.Data.ScopeSheetData | null;
    zoneOptions: Option[];
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
}>();

const writes = useScopeSheetWrites();
const claim = computed(() => claimUrl(page.claim_uuid));
const title = computed(() => `Scope sheet ${page.claim_reference}`);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb
        :trail="[
            { label: 'Claims', href: claimUrl() },
            { label: 'Claim Details', href: claim },
            { label: 'Scope Sheet' },
        ]"
    />
    <PageHeader
        title="Scope Sheet"
        subtitle="Record the property, the affected areas and register the inspection."
    >
        <template #actions>
            <Button as-child variant="outline" size="lg" :class="OUTLINE_ACCENT">
                <Link :href="claim">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to claim
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6">
        <ScopeSheetStart
            v-if="sheet === null"
            :page="page"
            :can-create="canCreate"
            :writes="writes"
        />
        <ScopeSheetEditor
            v-else
            :key="sheet.uuid"
            :page="page"
            :sheet="sheet"
            :zone-options="zoneOptions"
            :can-update="canUpdate"
            :can-delete="canDelete"
            :writes="writes"
        />
    </div>
</template>
