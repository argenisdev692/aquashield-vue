<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import RoleForm from './components/RoleForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { catalog, returnTo = null } = defineProps<{
    catalog: Modules.AccessControl.Data.PermissionCatalogData;
    returnTo?: string | null;
}>();
</script>

<template>
    <Head title="Create role" />
    <PageHeader
        title="Create role"
        subtitle="Name the role and choose the capabilities it grants. The permission matrix is searchable and grouped by module."
    />
    <RoleForm class="mt-6" :catalog="catalog" :return-to="returnTo" />
</template>
