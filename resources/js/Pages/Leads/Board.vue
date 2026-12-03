<script setup lang="ts">
/** The pipeline page; the board is shared with the Dashboard. */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Plus, Table2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import LeadKanban from '@/Modules/LeadAppointment/components/LeadKanban.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    columns,
    transitions,
    canUpdate,
    canCreate,
    canView,
    errors = undefined,
} = defineProps<{
    columns: Modules.LeadAppointment.Application.Dtos.LeadBoardColumnData[];
    transitions: Record<string, string[]>;
    canUpdate: boolean;
    canCreate: boolean;
    canView: boolean;
    errors?: Record<string, string>;
}>();

const total = computed(() => columns.reduce((sum, column) => sum + column.total, 0));
</script>

<template>
    <Head title="Leads board" />
    <PageHeader
        title="Leads pipeline"
        :subtitle="`${total} leads. Drag a card to a legal stage, or use the card's Move to menu.`"
    >
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link href="/leads">
                    <Table2 class="size-4" aria-hidden="true" />
                    Table view
                </Link>
            </Button>
            <Button v-if="canCreate" as-child size="header" class="gap-2">
                <Link href="/leads/create">
                    <Plus class="size-4" aria-hidden="true" />
                    New lead
                </Link>
            </Button>
        </template>
    </PageHeader>

    <LeadKanban
        class="mt-6"
        :columns="columns"
        :transitions="transitions"
        :can-update="canUpdate"
        :can-view="canView"
        :errors="errors"
    />
</template>
