<script setup lang="ts">
/** Read-only preview of what the selected roles grant, before the write. */
import { computed } from 'vue';
import { Tag } from '@/Components/ui/tag';

const { catalog, selectedRoles } = defineProps<{
    catalog: Modules.Users.Data.UserAccessCatalogData;
    selectedRoles: readonly string[];
}>();

const granted = computed(() =>
    [
        ...new Set(
            catalog.roles
                .filter((role) => selectedRoles.includes(role.name))
                .flatMap((role) => role.permissions),
        ),
    ].sort(),
);
</script>

<template>
    <div
        v-if="selectedRoles.length > 0"
        class="border-surface-200 bg-surface-50 dark:border-surface-800 dark:bg-surface-900/60 rounded-lg border px-3 py-2"
    >
        <p class="text-surface-700 dark:text-surface-200 text-xs font-medium">
            Granted by the selected {{ selectedRoles.length === 1 ? 'role' : 'roles' }}
        </p>
        <p v-if="granted.length === 0" class="text-surface-500 dark:text-surface-300 mt-1 text-xs">
            No permissions.
        </p>
        <span v-else class="mt-1.5 flex flex-wrap gap-1">
            <Tag v-for="permission in granted" :key="permission" variant="outline">
                {{ permission }}
            </Tag>
        </span>
    </div>
</template>
