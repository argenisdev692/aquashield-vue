<script setup lang="ts">
/** A claim without a sheet yet: start one, or say it has not been inspected. */
import { shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { ArrowRight, ClipboardCheck } from '@lucide/vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent } from '@/Components/ui/card';
import type { ScopeSheetWrites } from '../composables/useScopeSheet';
import { scopeSheetUrl } from '../definitions';
import ClaimSection from './ClaimSection.vue';

const DESCRIPTION_MAX = 255;

const { page, canCreate, writes } = defineProps<{
    page: Modules.ScopeSheets.Data.ScopeSheetPageData;
    canCreate: boolean;
    writes: ScopeSheetWrites;
}>();

const { busy, failure } = writes;
const description = shallowRef('');

const start = (): void => {
    writes.run('start', (options) =>
        router.post(scopeSheetUrl(page.claim_uuid), { description: description.value }, options),
    );
};
</script>

<template>
    <Card v-if="!canCreate">
        <CardContent class="py-10 text-center">
            <h2 class="text-lg font-bold">No scope sheet yet</h2>
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                This claim has not been inspected.
            </p>
        </CardContent>
    </Card>
    <ClaimSection
        v-else
        :icon="ClipboardCheck"
        title="Start the scope sheet"
        description="Photograph the property, record the affected areas, then register it to get the PDF."
    >
        <FormAlert :message="failure?.message" />
        <TextareaField
            v-model="description"
            label="Description"
            name="description"
            :rows="3"
            :maxlength="DESCRIPTION_MAX"
            placeholder="Optional summary printed under the claim information"
        />
        <div>
            <Button type="button" size="lg" :disabled="busy !== null" @click="start">
                Start scope sheet
                <ArrowRight class="size-4" aria-hidden="true" />
            </Button>
        </div>
    </ClaimSection>
</template>
