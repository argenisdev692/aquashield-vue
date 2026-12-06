<script setup lang="ts">
/**
 * Profile edit. Status and access are separate operations on the Show screen: a
 * profile save must never silently change a credential or a role.
 */
import { computed } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useFocusFirstInvalid, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useUserAvailability } from '@/Modules/Users/composables/useUserAvailability';
import { toUserProfileForm, updateUserSchema } from '@/Modules/Users/schemas/userProfile';
import UserProfileFields from './components/UserProfileFields.vue';
import UserStatusBadge from './components/UserStatusBadge.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { user } = defineProps<{
    user: Modules.Users.Data.ManagedUserData;
    googleMapsApiKey: string;
}>();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: toUserProfileForm(user),
    schema: updateUserSchema,
});

/* Only a value the administrator changed is probed. */
const email = useUserAvailability(
    'email',
    () => form.email,
    user.uuid,
    () => form.email !== user.email,
);
const username = useUserAvailability(
    'username',
    () => form.username,
    user.uuid,
    () => form.username !== (user.username ?? ''),
);
const blocked = computed(() =>
    [email.value.state, username.value.state].some(
        (state) => state === 'checking' || state === 'unavailable',
    ),
);

useUnsavedChangesWarning(() => form.isDirty);
// Each message prints once, under its field; focus lands on the first invalid one.
useFocusFirstInvalid(submitAttempts, errors);

const onSubmit = (): void => {
    if (!blocked.value) {
        submit(() => form.put(`/users/${user.uuid}`, { preserveScroll: true }));
    }
};
</script>

<template>
    <Head :title="`Edit ${user.name}`" />
    <PageHeader title="Edit user" :subtitle="`${user.name} · ${user.email}`" />

    <form class="mt-6 flex max-w-4xl flex-col gap-6" novalidate @submit.prevent="onSubmit">
        <UserStatusBadge class="self-start" :status="user.status" :label="user.status_label" />

        <Card>
            <CardHeader>
                <CardTitle>Identity and contact</CardTitle>
                <CardDescription>
                    Changing the e-mail address requires the owner to prove it again.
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

        <StickyFormBar
            :summary="`Editing ${user.name} · ${user.email}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            submit-label="Save changes"
            cancel-label="Cancel"
            discardable
            :disabled="blocked"
            @cancel="router.visit(`/users/${user.uuid}`)"
            @discard="form.reset()"
        />
    </form>
</template>
