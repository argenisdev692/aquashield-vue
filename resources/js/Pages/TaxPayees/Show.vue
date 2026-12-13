<script setup lang="ts">
/** A payee and every version of its W-9, newest first. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Download, Eye, FilePlus2, Pencil } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/Components/ui/table';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime, formatIsoDate } from '@/lib/date';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import PayeeDialog from '@/Modules/TaxDocuments/components/PayeeDialog.vue';
import { useW9Download } from '@/Modules/TaxDocuments/composables/useW9Download';
import { PAYEE_KIND_LABELS, STATUS_LABELS, STATUS_VARIANTS } from '@/Modules/TaxDocuments/labels';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { payee, formAbilities, canCreate, canUpdate } = defineProps<{
    payee: Modules.TaxDocuments.Data.TaxPayeeHistoryData;
    /** One entry per version, in the same order. */
    formAbilities: Modules.TaxDocuments.Data.W9FormAbilitiesData[];
    canCreate: boolean;
    canUpdate: boolean;
}>();

const abilitiesOf = computed(() => new Map(formAbilities.map((entry) => [entry.uuid, entry])));
const hasDraft = computed(() => payee.forms.some((form) => form.status === 'draft'));

const renaming = shallowRef(false);
const starting = shallowRef(false);
const actionError = shallowRef<string | null>(null);

/* A copy of the signed version, so a correction does not retype the number. */
const startVersion = (): void => {
    if (starting.value) {
        return;
    }

    starting.value = true;
    actionError.value = null;
    router.post(
        `/tax-payees/${payee.uuid}/w9-forms`,
        {},
        {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                actionError.value = message;
            }),
            onFinish: () => {
                starting.value = false;
            },
        },
    );
};

/* Fetched, so a refusal is a message here and not an error page in place of the app. */
const { pending: downloading, error: downloadError, download } = useW9Download();
</script>

<template>
    <Head :title="payee.display_name" />
    <PageHeader :title="payee.display_name">
        <template #actions>
            <Button as-child variant="outline">
                <Link href="/tax-payees">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Tax documents
                </Link>
            </Button>
            <!-- The company is named by its company data, so the server refuses to rename it. -->
            <Button
                v-if="canUpdate && payee.kind !== 'company'"
                variant="outline"
                @click="renaming = true"
            >
                <Pencil class="size-4" aria-hidden="true" />
                Rename
            </Button>
            <AppButton v-if="canCreate && !hasDraft" :loading="starting" @click="startVersion">
                <FilePlus2 class="size-4" aria-hidden="true" />
                {{ payee.forms.length === 0 ? 'Start the W-9' : 'New version' }}
            </AppButton>
        </template>
    </PageHeader>

    <FormAlert class="mt-4" :message="actionError ?? downloadError" />

    <Card class="mt-6">
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                Versions
                <Tag variant="outline">{{ PAYEE_KIND_LABELS[payee.kind] }}</Tag>
            </CardTitle>
            <CardDescription>
                Only a draft can be edited. A correction is a new version; the signed ones stay as
                history.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <p
                v-if="payee.forms.length === 0"
                class="text-surface-600 dark:text-surface-300 text-sm"
            >
                This payee has no W-9 yet.
            </p>
            <Table v-else>
                <TableCaption class="sr-only">
                    Versions of the W-9 of {{ payee.display_name }}, newest first
                </TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead scope="col">Version</TableHead>
                        <TableHead scope="col">Status</TableHead>
                        <TableHead scope="col" class="hidden sm:table-cell">Signed by</TableHead>
                        <TableHead scope="col" class="hidden md:table-cell">Signed on</TableHead>
                        <TableHead scope="col" class="hidden lg:table-cell">Started</TableHead>
                        <TableHead scope="col"><span class="sr-only">Actions</span></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="form in payee.forms" :key="form.uuid">
                        <TableCell class="font-medium tabular-nums">{{ form.version }}</TableCell>
                        <TableCell>
                            <Tag :variant="STATUS_VARIANTS[form.status]">{{
                                STATUS_LABELS[form.status]
                            }}</Tag>
                        </TableCell>
                        <TableCell class="hidden sm:table-cell">
                            <template v-if="form.signed_by_name">{{
                                form.signed_by_name
                            }}</template>
                            <NotSet v-else />
                        </TableCell>
                        <TableCell class="hidden md:table-cell">
                            <template v-if="form.signed_on">{{
                                formatIsoDate(form.signed_on)
                            }}</template>
                            <NotSet v-else />
                        </TableCell>
                        <TableCell class="hidden whitespace-nowrap tabular-nums lg:table-cell">
                            {{ formatDateTime(form.created_at) }}
                        </TableCell>
                        <TableCell>
                            <div class="flex justify-end gap-1">
                                <Button as-child size="sm" variant="outline">
                                    <Link :href="`/w9-forms/${form.uuid}`">
                                        <Eye class="size-4" aria-hidden="true" />
                                        View
                                        <span class="sr-only">version {{ form.version }}</span>
                                    </Link>
                                </Button>
                                <Button
                                    v-if="abilitiesOf.get(form.uuid)?.can_download"
                                    size="sm"
                                    variant="outline"
                                    :disabled="downloading !== null"
                                    :aria-busy="downloading === form.uuid || undefined"
                                    @click="download(form.uuid)"
                                >
                                    <Download class="size-4" aria-hidden="true" />
                                    PDF
                                    <span class="sr-only">of version {{ form.version }}</span>
                                </Button>
                            </div>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </CardContent>
    </Card>

    <PayeeDialog v-if="renaming" :payee="payee" @close="renaming = false" />
</template>
