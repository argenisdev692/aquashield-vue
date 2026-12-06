<script setup lang="ts">
/** Close a day or open an extra one. The calendar can prefill the date. */
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import ExceptionForm from './components/ExceptionForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { defaults, timezone } = defineProps<{
    defaults: { date: string | null; is_available: boolean };
    timezone: string;
}>();
</script>

<template>
    <Head title="New availability exception" />
    <PageHeader
        title="Block or open a day"
        :subtitle="`A closure overrides the weekly hours for that date. The operator sees it before booking a visit in ${timezone}.`"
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
    <ExceptionForm
        :key="defaults.date ?? 'new'"
        class="mt-6"
        :defaults="defaults"
        :timezone="timezone"
    />
</template>
