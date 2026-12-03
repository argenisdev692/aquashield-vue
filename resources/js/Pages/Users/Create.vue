<script setup lang="ts">
/**
 * Onboarding. No visible credential by default: a signed invitation, or a
 * temporary password with a forced change. Both are enforced by the server.
 */
import { computed } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import { KeyRound, Mail, ShieldCheck } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import MultiSelectField from '@/Components/Forms/MultiSelectField.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import SwitchField from '@/Components/Forms/SwitchField.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH } from '@/lib/auth';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useUserAvailability } from '@/Modules/Users/composables/useUserAvailability';
import {
    createUserSchema,
    toUserProfileForm,
    type CreateUserForm,
} from '@/Modules/Users/schemas/userProfile';
import RoleGrantSummary from './components/RoleGrantSummary.vue';
import UserProfileFields from './components/UserProfileFields.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { catalog } = defineProps<{
    catalog: Modules.Users.Data.UserAccessCatalogData;
    googleMapsApiKey: string;
}>();

const initial: CreateUserForm = {
    ...toUserProfileForm(),
    roles: [],
    permissions: [],
    send_invitation: true,
    temporary_password: '',
    temporary_password_confirmation: '',
};

const { form, errors, submit, submitAttempts, touch, setField, setFields } = useZodForm({
    initial,
    schema: createUserSchema,
});

const email = useUserAvailability('email', () => form.email);
const username = useUserAvailability('username', () => form.username);
const blocked = computed(() =>
    [email.value.state, username.value.state].some(
        (state) => state === 'checking' || state === 'unavailable',
    ),
);

useUnsavedChangesWarning(() => form.isDirty);

const roleOptions = computed(() =>
    catalog.roles.map((role) => ({ value: role.name, label: role.name })),
);
const permissionOptions = computed(() =>
    catalog.permissions.map((permission) => ({ value: permission, label: permission })),
);

const counted = (count: number, word: string): string =>
    `${count} ${count === 1 ? word : `${word}s`}`;
const summary = computed(
    () =>
        `${form.send_invitation ? 'Invitation' : 'Temporary password'} · ${
            form.email || 'no email yet'
        } · ${counted(form.roles.length, 'role')} · ${counted(form.permissions.length, 'permission')}`,
);

const onSubmit = (): void => {
    if (!blocked.value) {
        submit(() => form.post('/users', { preserveScroll: true }));
    }
};
</script>

<template>
    <Head title="Create user" />
    <PageHeader title="Create user" />

    <form class="mt-6 flex max-w-4xl flex-col gap-6" novalidate @submit.prevent="onSubmit">
        <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />

        <Card>
            <CardHeader>
                <CardTitle>Identity and contact</CardTitle>
                <CardDescription>
                    The invitation and every audit entry use this identity.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <UserProfileFields
                    :data="form"
                    :errors="errors"
                    :availability="{ username, email }"
                    :google-maps-api-key="googleMapsApiKey"
                    :disabled="form.processing"
                    @change="setFields"
                    @blur="touch"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <ShieldCheck class="text-aq-accent size-4" aria-hidden="true" />
                    Access
                </CardTitle>
                <CardDescription>
                    A role grants its permission set. Direct overrides are added on top of the role,
                    never instead of it.
                </CardDescription>
            </CardHeader>
            <CardContent class="grid gap-4 sm:grid-cols-2">
                <MultiSelectField
                    label="Roles"
                    name="roles"
                    placeholder="No role"
                    :options="roleOptions"
                    :model-value="form.roles"
                    :error="errors.roles"
                    :disabled="form.processing"
                    @update:model-value="setField('roles', $event)"
                />
                <MultiSelectField
                    label="Direct permissions"
                    name="permissions"
                    placeholder="No overrides"
                    :options="permissionOptions"
                    :model-value="form.permissions"
                    :error="errors.permissions"
                    :disabled="form.processing"
                    @update:model-value="setField('permissions', $event)"
                />
                <RoleGrantSummary
                    class="sm:col-span-2"
                    :catalog="catalog"
                    :selected-roles="form.roles"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <Mail
                        v-if="form.send_invitation"
                        class="text-aq-accent size-4"
                        aria-hidden="true"
                    />
                    <KeyRound v-else class="text-aq-warning size-4" aria-hidden="true" />
                    Handover
                </CardTitle>
                <CardDescription>
                    Recommended: the user chooses their own password through a signed link that
                    expires in 48 hours.
                </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-col gap-4">
                <SwitchField
                    label="Send activation email"
                    name="send_invitation"
                    description="The account stays invited and cannot sign in until the link is used."
                    :model-value="form.send_invitation"
                    :disabled="form.processing"
                    @update:model-value="setField('send_invitation', $event)"
                />
                <div v-if="!form.send_invitation" class="grid gap-4 sm:grid-cols-2">
                    <PasswordField
                        label="Temporary password"
                        name="temporary_password"
                        required
                        autocomplete="new-password"
                        :maxlength="PASSWORD_MAX_LENGTH"
                        :hint="PASSWORD_HINT"
                        :model-value="form.temporary_password"
                        :error="errors.temporary_password"
                        @update:model-value="setField('temporary_password', $event)"
                        @blur="touch('temporary_password')"
                    />
                    <PasswordField
                        label="Confirm temporary password"
                        name="temporary_password_confirmation"
                        required
                        autocomplete="new-password"
                        :maxlength="PASSWORD_MAX_LENGTH"
                        :model-value="form.temporary_password_confirmation"
                        :error="errors.temporary_password_confirmation"
                        @update:model-value="setField('temporary_password_confirmation', $event)"
                        @blur="touch('temporary_password_confirmation')"
                    />
                </div>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            submit-label="Create user"
            cancel-label="Cancel"
            idle-label="New account"
            idle-tone="neutral"
            processing-label="Creating…"
            :disabled="blocked"
            @cancel="router.visit('/users')"
        />
    </form>
</template>
