<script setup lang="ts">
/**
 * Roles and direct permissions: two forms, two endpoints, two audit events. The
 * role form replaces the role set; the other manages direct overrides only.
 */
import { computed } from 'vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import MultiSelectField from '@/Components/Forms/MultiSelectField.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useZodForm } from '@/lib/forms';
import { userPermissionsSchema, userRolesSchema } from '@/Modules/Users/schemas/userAccess';
import RoleGrantSummary from './RoleGrantSummary.vue';

const { user, catalog } = defineProps<{
    user: Modules.Users.Data.ManagedUserData;
    catalog: Modules.Users.Data.UserAccessCatalogData;
    canAssignRoles: boolean;
    canAssignPermissions: boolean;
}>();

const {
    form: roles,
    errors: roleErrors,
    submit: submitRoles,
    submitAttempts: roleAttempts,
    setField: setRoles,
} = useZodForm({ initial: { roles: [...user.roles] }, schema: userRolesSchema });

const {
    form: permissions,
    errors: permissionErrors,
    submit: submitPermissions,
    submitAttempts: permissionAttempts,
    setField: setPermissions,
} = useZodForm({
    initial: { permissions: [...user.direct_permissions] },
    schema: userPermissionsSchema,
});

const roleOptions = computed(() =>
    catalog.roles.map((role) => ({ value: role.name, label: role.name })),
);
const permissionOptions = computed(() =>
    catalog.permissions.map((permission) => ({ value: permission, label: permission })),
);

const saveRoles = (): void =>
    submitRoles(() => roles.put(`/users/${user.uuid}/roles`, { preserveScroll: true }));
const savePermissions = (): void =>
    submitPermissions(() =>
        permissions.put(`/users/${user.uuid}/permissions`, { preserveScroll: true }),
    );
</script>

<template>
    <div v-if="canAssignRoles || canAssignPermissions" class="grid gap-6">
        <Card v-if="canAssignRoles">
            <CardHeader>
                <CardTitle>Roles</CardTitle>
                <CardDescription>
                    Replaces the role set. A role grants its permission list; removing a role
                    removes those grants.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form class="flex flex-col gap-4" novalidate @submit.prevent="saveRoles">
                    <FormErrorSummary :errors="roleErrors" :submit-attempts="roleAttempts" />
                    <MultiSelectField
                        label="Assigned roles"
                        name="roles"
                        hint="A user can hold more than one role; the union of their permissions applies."
                        :options="roleOptions"
                        :model-value="roles.roles"
                        :error="roleErrors.roles"
                        :disabled="roles.processing"
                        @update:model-value="setRoles('roles', $event)"
                    />
                    <RoleGrantSummary :catalog="catalog" :selected-roles="roles.roles" />
                    <FormActions
                        submit-label="Save roles"
                        :loading="roles.processing"
                        :disabled="roles.processing"
                    />
                </form>
            </CardContent>
        </Card>

        <Card v-if="canAssignPermissions">
            <CardHeader>
                <CardTitle>Direct permissions</CardTitle>
                <CardDescription>
                    Added on top of the roles. Removing a direct permission leaves the role-derived
                    access intact.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form class="flex flex-col gap-4" novalidate @submit.prevent="savePermissions">
                    <FormErrorSummary
                        :errors="permissionErrors"
                        :submit-attempts="permissionAttempts"
                    />
                    <MultiSelectField
                        label="Overrides"
                        name="permissions"
                        search-placeholder="Search permissions…"
                        :options="permissionOptions"
                        :model-value="permissions.permissions"
                        :error="permissionErrors.permissions"
                        :disabled="permissions.processing"
                        @update:model-value="setPermissions('permissions', $event)"
                    />
                    <FormActions
                        submit-label="Save direct permissions"
                        :loading="permissions.processing"
                        :disabled="permissions.processing"
                    />
                </form>
            </CardContent>
        </Card>
    </div>
</template>
