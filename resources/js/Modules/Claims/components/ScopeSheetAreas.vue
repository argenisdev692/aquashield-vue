<script setup lang="ts">
/**
 * The affected areas, in the order they print: add one from the zone catalogue,
 * write its notes, add its photos, move it or take it off.
 */
import { computed, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { Plus, Trash2 } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import SortableList from '@/Components/Forms/SortableList.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent } from '@/Components/ui/card';
import type { ScopeSheetWrites } from '../composables/useScopeSheet';
import { scopeSheetUrl, type Option } from '../definitions';
import AreaBody from './AreaBody.vue';
import AreaHeading from './AreaHeading.vue';
import ClaimSection from './ClaimSection.vue';

type Zone = Modules.ScopeSheets.Data.ScopeSheetZoneData;

const NOTES_MAX = 2000;

const ADD = 'add-area';
/** Moving or removing an area. */
const LIST = 'areas';

const { page, zones, zoneOptions, writes, canEdit } = defineProps<{
    page: Modules.ScopeSheets.Data.ScopeSheetPageData;
    zones: Zone[];
    zoneOptions: Option[];
    writes: ScopeSheetWrites;
    canEdit: boolean;
}>();

const { busy: writing, failure } = writes;
const base = scopeSheetUrl(page.claim_uuid, '/zones');
const zone = shallowRef<string | null>(null);
const notes = shallowRef('');
const removing = shallowRef<Zone | null>(null);
const busy = computed(() => writing.value !== null);
const full = computed(() => zones.length >= page.max_zones);

/* The arrangement on its way to the server, or the server's own. */
const order = shallowRef<readonly string[] | null>(null);
const rows = computed(() => {
    const arranged =
        order.value === null
            ? zones
            : order.value.flatMap((uuid) => zones.find((area) => area.uuid === uuid) ?? []);

    return arranged.map((area) => ({ id: area.uuid, area }));
});

const arrange = (next: ReadonlyArray<{ id: string }>): void => {
    const uuids = next.map((row) => row.id);
    const started = writes.run(
        LIST,
        (options) => router.put(`${base}/order`, { uuids }, options),
        undefined,
        // Saved: the props carry this order. Refused: show the server's.
        () => {
            order.value = null;
        },
    );

    if (started) {
        order.value = uuids;
    }
};

const add = (): void => {
    writes.run(
        ADD,
        (options) => router.post(base, { zone_uuid: zone.value, notes: notes.value }, options),
        () => {
            zone.value = null;
            notes.value = '';
        },
    );
};

const remove = (): void => {
    const area = removing.value;
    removing.value = null;

    if (area !== null) {
        writes.run(LIST, (options) => router.delete(`${base}/${area.uuid}`, options));
    }
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <ClaimSection
            v-if="canEdit"
            :icon="Plus"
            title="Add an affected area"
            description="Areas print in this order, each with its photos and notes."
        >
            <FormAlert :message="failure?.section === ADD ? failure.message : null" />
            <div class="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)_auto] lg:items-end">
                <SelectField
                    label="Area"
                    name="zone_uuid"
                    :model-value="zone"
                    :options="zoneOptions"
                    placeholder="Choose a zone"
                    :disabled="full"
                    @update:model-value="(value) => (zone = value === null ? null : String(value))"
                />
                <TextareaField
                    v-model="notes"
                    label="Notes"
                    name="new_area_notes"
                    :rows="2"
                    :maxlength="NOTES_MAX"
                    placeholder="Optional"
                    :disabled="full"
                />
                <Button type="button" :disabled="busy || full || zone === null" @click="add">
                    <Plus class="size-4" aria-hidden="true" />
                    Add area
                </Button>
            </div>
            <p
                v-if="zoneOptions.length === 0"
                class="text-surface-600 dark:text-surface-300 text-sm"
            >
                No zones are set up yet. Ask an administrator to add them under Zones.
            </p>
            <p v-if="full" class="text-surface-600 dark:text-surface-300 text-sm">
                A scope sheet holds at most {{ page.max_zones }} areas.
            </p>
        </ClaimSection>

        <FormAlert :message="failure?.section === LIST ? failure.message : null" />

        <p
            v-if="zones.length === 0"
            class="border-aq-content-line text-surface-600 dark:text-surface-300 rounded-xl border border-dashed py-10 text-center text-sm"
        >
            No affected areas yet.
        </p>
        <SortableList
            v-else-if="canEdit"
            :items="rows"
            layout="stack"
            :disabled="busy"
            label="Affected areas"
            :item-label="({ area }) => `${area.zone_name}, area ${area.position}`"
            @update:items="arrange"
        >
            <template #header="{ item }">
                <AreaHeading :area="item.area" />
            </template>
            <template #actions="{ item }">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    :aria-label="`Remove ${item.area.zone_name}, area ${item.area.position}`"
                    :disabled="busy"
                    @click="removing = item.area"
                >
                    <Trash2 class="text-aq-danger-strong size-4" aria-hidden="true" />
                </Button>
            </template>
            <template #default="{ item }">
                <AreaBody :area="item.area" :page="page" :writes="writes" can-edit />
            </template>
        </SortableList>
        <template v-else>
            <Card v-for="area in zones" :key="area.uuid">
                <CardContent class="flex flex-col gap-4">
                    <AreaHeading :area="area" />
                    <AreaBody :area="area" :page="page" :writes="writes" :can-edit="false" />
                </CardContent>
            </Card>
        </template>

        <CrudDialog
            :open="removing !== null"
            title="Remove area?"
            description="Its photos and notes are deleted from the scope sheet."
            confirm-label="Remove"
            confirm-variant="destructive"
            :confirm-disabled="busy"
            @update:open="(open) => !open && (removing = null)"
            @confirm="remove"
        >
            <p class="text-sm">{{ removing?.zone_name }}</p>
        </CrudDialog>
    </div>
</template>
