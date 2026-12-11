<script setup lang="ts">
/** One version of a W-9: its fields, and for a draft the ways to finish it. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Download, Pencil, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import W9FormDetails from '@/Modules/TaxDocuments/components/W9FormDetails.vue';
import W9ScanPanel from '@/Modules/TaxDocuments/components/W9ScanPanel.vue';
import W9SignPanel from '@/Modules/TaxDocuments/components/W9SignPanel.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { form, payee, abilities, certification, signerName } = defineProps<{
    form: Modules.TaxDocuments.Data.W9FormData;
    payee: Modules.TaxDocuments.Data.TaxPayeeData;
    abilities: Modules.TaxDocuments.Data.W9FormAbilitiesData;
    /** The wording to accept; only sent to the one who may sign on screen. */
    certification: Modules.TaxDocuments.Data.W9CertificationData | null;
    signerName: string;
}>();

const title = computed(() => `W-9, version ${form.version}`);
const draft = computed(() => form.status === 'draft');

const deleteOpen = shallowRef(false);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const askDelete = (): void => {
    deleteError.value = null;
    deleteOpen.value = true;
};

const confirmDelete = (): void => {
    if (deletePending.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(`/w9-forms/${form.uuid}`, {
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The draft could not be deleted. Try again.'),
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

/* The server builds the file and sends it as an attachment: no Inertia visit. */
const download = (): void => {
    window.location.assign(`/w9-forms/${form.uuid}/pdf`);
};
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" :subtitle="payee.display_name">
        <template #actions>
            <Button as-child variant="outline">
                <Link :href="`/tax-payees/${payee.uuid}`">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    {{ payee.display_name }}
                </Link>
            </Button>
            <Button v-if="abilities.can_download" variant="outline" @click="download">
                <Download class="size-4" aria-hidden="true" />
                {{ draft ? 'Preview PDF' : 'Download PDF' }}
            </Button>
            <Button v-if="abilities.can_update" as-child>
                <Link :href="`/w9-forms/${form.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <Button v-if="abilities.can_delete" variant="destructive" @click="askDelete">
                <Trash2 class="size-4" aria-hidden="true" />
                Delete draft
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6">
        <W9FormDetails :form="form" />
    </div>

    <div
        v-if="draft && (certification !== null || abilities.can_file_signed_copy)"
        class="mt-6 flex flex-col gap-6"
    >
        <W9SignPanel
            v-if="certification !== null"
            :form-uuid="form.uuid"
            :certification="certification"
            :signer-name="signerName"
        />
        <W9ScanPanel v-if="abilities.can_file_signed_copy" :form-uuid="form.uuid" />
    </div>

    <CrudDialog
        v-model:open="deleteOpen"
        title="Delete this draft?"
        description="The draft is removed for good. A signed version is never deleted."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ payee.display_name }}, version {{ form.version }}
        </p>
    </CrudDialog>
</template>
