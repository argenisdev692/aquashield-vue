<script setup lang="ts">
/** The notes and photos of one affected area. */
import { computed, shallowRef, watch } from 'vue';
import { router } from '@inertiajs/vue3';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { useUnsavedChangesWarning } from '@/lib/forms';
import type { ScopeSheetWrites } from '../composables/useScopeSheet';
import { OUTLINE_ACCENT, scopeSheetUrl } from '../definitions';
import ScopeSheetAlbum from './ScopeSheetAlbum.vue';

const NOTES_MAX = 2000;

const { area, page, writes, canEdit } = defineProps<{
    area: Modules.ScopeSheets.Data.ScopeSheetZoneData;
    page: Modules.ScopeSheets.Data.ScopeSheetPageData;
    writes: ScopeSheetWrites;
    canEdit: boolean;
}>();

const { busy, failure } = writes;
const url = scopeSheetUrl(page.claim_uuid, `/zones/${area.uuid}`);
const notes = shallowRef(area.notes ?? '');
const dirty = computed(() => notes.value !== (area.notes ?? ''));

/* New notes from the server replace the draft. */
watch(
    () => area.notes,
    (saved) => {
        notes.value = saved ?? '';
    },
);

useUnsavedChangesWarning(dirty);

const save = (): void => {
    writes.run(url, (options) => router.patch(url, { notes: notes.value }, options));
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <template v-if="canEdit">
            <FormAlert :message="failure?.section === url ? failure.message : null" />
            <TextareaField
                v-model="notes"
                :label="`Notes for ${area.zone_name}`"
                :name="`notes_${area.uuid}`"
                :rows="3"
                :maxlength="NOTES_MAX"
                placeholder="Damage observed, measurements, materials"
            />
            <div v-if="dirty" class="flex flex-wrap items-center gap-3">
                <Button
                    type="button"
                    variant="outline"
                    :class="OUTLINE_ACCENT"
                    :disabled="busy !== null"
                    @click="save"
                >
                    Save notes
                </Button>
                <span class="text-surface-600 dark:text-surface-300 text-sm">Not saved yet.</span>
            </div>
        </template>
        <p v-else class="text-sm whitespace-pre-line">{{ area.notes ?? 'No notes.' }}</p>
        <ScopeSheetAlbum
            :name="area.zone_name"
            :photos="area.photos"
            :max="page.max_zone_photos"
            :batch="page.max_upload_batch"
            :url="`${url}/photos`"
            :writes="writes"
            :can-edit="canEdit"
        />
    </div>
</template>
