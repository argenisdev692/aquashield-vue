<script setup lang="ts">
/**
 * Create and edit surface for one role. A system role keeps its name; the
 * permission set stays editable because that is how SUPER_ADMIN is repaired.
 */
import { computed, type HTMLAttributes } from 'vue';
import { router } from '@inertiajs/vue3';
import { ShieldCheck } from '@lucide/vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { cn } from '@/lib/utils';
import { accessControlUrls } from '@/Modules/AccessControl/endpoints';
import { roleSchema } from '@/Modules/AccessControl/schemas/role';
import PermissionMatrix from './PermissionMatrix.vue';

/* Two roots (form and dialog), so the page's class is applied by hand. */
defineOptions({ inheritAttrs: false });

const {
    role = undefined,
    catalog,
    returnTo = null,
    class: className = undefined,
} = defineProps<{
    role?: Modules.AccessControl.Data.RoleDetailData;
    catalog: Modules.AccessControl.Data.PermissionCatalogData;
    returnTo?: string | null;
    class?: HTMLAttributes['class'];
}>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: {
        name: role?.name ?? '',
        permissions: [...(role?.permissions ?? [])],
        return_to: returnTo ?? '',
    },
    schema: roleSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const systemRole = computed(() => role?.is_system === true);
const summary = computed(() => {
    const count = form.permissions.length;
    const permissions = `${count} permission${count === 1 ? '' : 's'}`;
    const suffix = systemRole.value ? ' · system role' : '';

    return `${permissions} · ${form.name || 'unnamed role'}${suffix}`;
});

const onSubmit = (): void => {
    submit(() => {
        if (role) {
            form.put(accessControlUrls.role(role.uuid), { preserveScroll: true });

            return;
        }

        form.post(accessControlUrls.roles, { preserveScroll: true });
    });
};
</script>

<template>
    <form
        :class="cn('mx-auto flex max-w-6xl flex-col gap-6', className)"
        novalidate
        @submit.prevent="onSubmit"
    >
        <FormErrorSummary
            :errors="errors"
            :labels="{ name: 'Role name', permissions: 'Permissions' }"
            :submit-attempts="submitAttempts"
        />

        <Card>
            <CardHeader>
                <CardTitle>Identity</CardTitle>
                <CardDescription>
                    The guard is fixed to <code>web</code>. Names are uppercase identifiers so a
                    route middleware and this screen cannot drift apart.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <TextField
                    label="Role name"
                    name="name"
                    :hint="
                        systemRole
                            ? 'System role names are fixed. The permission set is still editable.'
                            : 'Example: CLAIMS_REVIEWER. Letters, digits and underscores only.'
                    "
                    :readonly="systemRole"
                    required
                    maxlength="64"
                    autocapitalize="characters"
                    :autofocus="role === undefined"
                    :disabled="form.processing"
                    :model-value="form.name"
                    :error="errors.name"
                    @update:model-value="setField('name', $event.toUpperCase())"
                    @blur="touch('name')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <ShieldCheck class="text-aq-accent size-4" aria-hidden="true" />
                    Permissions
                </CardTitle>
                <CardDescription>
                    A role carries exactly this set. Saving replaces the previous set; it is not
                    additive.
                    <template v-if="role?.name === 'SUPER_ADMIN'">
                        SUPER_ADMIN must keep the access-management permissions; the server rejects
                        a set that removes them.
                    </template>
                </CardDescription>
            </CardHeader>
            <CardContent>
                <PermissionMatrix
                    :permissions="catalog.permissions"
                    :model-value="form.permissions"
                    :disabled="form.processing"
                    :error="errors.permissions"
                    @update:model-value="setField('permissions', $event)"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="role ? 'Save role' : 'Create role'"
            cancel-label="Cancel"
            :idle-label="role ? 'Role loaded' : 'New role'"
            idle-tone="neutral"
            :processing-label="role ? 'Saving…' : 'Creating…'"
            @cancel="router.visit(accessControlUrls.roles)"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
