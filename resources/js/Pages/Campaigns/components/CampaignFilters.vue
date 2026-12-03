<script setup lang="ts">
/** The server owns the applied filters; the drafts follow it, not the reverse. */
import { shallowRef, watch } from 'vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';

const { search, status, hasFilters } = defineProps<{
    search: string;
    status: string;
    hasFilters: boolean;
}>();

const emit = defineEmits<{
    apply: [patch: { search?: string; status?: string }];
    clear: [];
}>();

const STATUS_OPTIONS = [
    { label: 'All statuses', value: 'all' },
    { label: 'Draft', value: 'draft' },
    { label: 'Script review', value: 'script_review' },
    { label: 'Script approved', value: 'script_approved' },
    { label: 'Assets generating', value: 'assets_generating' },
    { label: 'Assets review', value: 'assets_review' },
    { label: 'Video pending', value: 'video_generation_pending' },
    { label: 'Video generating', value: 'video_generating' },
    { label: 'Assembly pending', value: 'assembly_pending' },
    { label: 'Assembling', value: 'assembling' },
    { label: 'Completed', value: 'completed' },
    { label: 'Failed', value: 'failed' },
    { label: 'Published', value: 'published' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Suspended', value: 'suspended' },
];

const draft = shallowRef(search);

watch(
    () => search,
    (next) => {
        draft.value = next;
    },
);

const onStatus = (value: string | number | null): void => {
    const next = value === null || value === 'all' ? '' : String(value);

    emit('apply', { status: next, search: draft.value });
};
</script>

<template>
    <form
        aria-label="Campaign filters"
        class="flex flex-wrap items-end gap-2"
        @submit.prevent="emit('apply', { search: draft })"
    >
        <div class="min-w-48 flex-1">
            <TextField
                v-model="draft"
                label="Search"
                name="search"
                placeholder="Topic or headline…"
                maxlength="255"
            />
        </div>
        <div class="w-52">
            <SelectField
                label="Status"
                name="status"
                :options="STATUS_OPTIONS"
                :model-value="status || 'all'"
                @update:model-value="onStatus"
            />
        </div>
        <Button type="submit" variant="outline" size="header">Search</Button>
        <Button v-if="hasFilters" variant="ghost" size="header" @click="emit('clear')">
            Clear
        </Button>
    </form>
</template>
