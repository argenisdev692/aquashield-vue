<script setup lang="ts">
/** Change one date's exception. */
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import ExceptionForm from './components/ExceptionForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { exception, timezone } = defineProps<{
    exception: Modules.LeadAppointment.Application.Dtos.AvailabilityExceptionData;
    timezone: string;
}>();
</script>

<template>
    <Head title="Edit availability exception" />
    <PageHeader
        :title="`Edit ${exception.date}`"
        :subtitle="`Dates and windows are read in ${timezone}. A closed day disappears from the operator's bookable slots.`"
    >
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link href="/availability">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to availability
                </Link>
            </Button>
        </template>
    </PageHeader>
    <ExceptionForm :key="exception.uuid" class="mt-6" :exception="exception" :timezone="timezone" />
</template>
