<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import RoleForm from './components/RoleForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    role,
    catalog,
    returnTo = null,
} = defineProps<{
    role: Modules.AccessControl.Data.RoleDetailData;
    catalog: Modules.AccessControl.Data.PermissionCatalogData;
    returnTo?: string | null;
}>();

const subtitle = computed(() => {
    const users = `${role.users_count} user${role.users_count === 1 ? '' : 's'}`;

    return `${users}. Saving replaces the permission set. The role name is fixed for system roles.`;
});
</script>

<template>
    <Head :title="`Edit ${role.name}`" />
    <PageHeader :title="`Edit ${role.name}`" :subtitle="subtitle" />
    <RoleForm :key="role.uuid" class="mt-6" :role="role" :catalog="catalog" :return-to="returnTo" />
</template>
