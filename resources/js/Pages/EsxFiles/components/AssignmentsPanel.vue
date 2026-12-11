<script setup lang="ts">
/**
 * Who a file is shared with. The set is replaced whole, so an empty one unshares it.
 * The server decides who may receive a file: it refuses an inactive adjuster.
 */
import { computed, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import MultiSelectField from '@/Components/Forms/MultiSelectField.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';

type Adjuster = Shared.Application.DTOs.SelectOptionData;

/** Mirrors `SyncEsxFileAssignmentsRequest`; the server stays authoritative. */
const MAX_ADJUSTERS = 50;

const { fileUuid, assignees, options } = defineProps<{
    fileUuid: string;
    /** Who has the file now. */
    assignees: readonly Adjuster[];
    /** Every adjuster that may be chosen. */
    options: readonly Adjuster[];
}>();

const selected = shallowRef<string[]>(assignees.map((adjuster) => adjuster.value));
const processing = shallowRef(false);
const saveError = shallowRef<string | null>(null);

/* An adjuster who has the file but is no longer on offer keeps their name. */
const choices = computed(() => {
    const known = new Set(options.map((option) => option.value));

    return [...options, ...assignees.filter((adjuster) => !known.has(adjuster.value))].map(
        (adjuster) => ({ value: adjuster.value, label: adjuster.label }),
    );
});

const saved = computed(() => new Set(assignees.map((adjuster) => adjuster.value)));
const dirty = computed(
    () =>
        selected.value.length !== saved.value.size ||
        selected.value.some((value) => !saved.value.has(value)),
);
const tooMany = computed(() =>
    selected.value.length > MAX_ADJUSTERS
        ? `Share a file with ${MAX_ADJUSTERS} public adjusters at most`
        : undefined,
);

const save = (): void => {
    if (processing.value || tooMany.value !== undefined) {
        return;
    }

    processing.value = true;
    saveError.value = null;
    router.put(
        `/esx-files/${fileUuid}/assignments`,
        { public_adjuster_uuids: selected.value },
        {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                saveError.value = message;
            }, 'The public adjusters could not be updated. Try again.'),
            onFinish: () => {
                processing.value = false;
            },
        },
    );
};
</script>

<template>
    <Card class="mt-6">
        <CardHeader>
            <CardTitle>Shared with</CardTitle>
            <CardDescription>
                A public adjuster you choose can read and download this file while it is active.
                They cannot change it, and they cannot see who else has it.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form class="flex flex-col gap-4" novalidate @submit.prevent="save">
                <FormAlert :message="saveError" />
                <MultiSelectField
                    v-model="selected"
                    label="Public adjusters"
                    name="public_adjuster_uuids"
                    :options="choices"
                    placeholder="Not shared with anyone"
                    search-placeholder="Search public adjusters…"
                    empty-text="No public adjusters found."
                    :max-visible-chips="5"
                    :disabled="processing"
                    :error="tooMany"
                />
                <div class="flex justify-end">
                    <AppButton
                        type="submit"
                        :loading="processing"
                        :disabled="!dirty || tooMany !== undefined"
                    >
                        Save sharing
                    </AppButton>
                </div>
            </form>
        </CardContent>
    </Card>
</template>
