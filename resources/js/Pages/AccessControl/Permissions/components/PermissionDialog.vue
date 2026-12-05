<script setup lang="ts">
/**
 * Create or rename the single editable field of a permission. The page keys
 * this component, so opening another row starts a fresh form.
 */
import { formFailureHandlers } from '@/lib/inertia-errors';
import { shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { accessControlUrls } from '@/Modules/AccessControl/endpoints';
import { permissionSchema } from '@/Modules/AccessControl/schemas/permission';

const { permission = undefined, returnTo } = defineProps<{
    permission?: Modules.AccessControl.Data.PermissionData;
    /** The filtered index to return to after a successful write. */
    returnTo: string;
}>();

const emit = defineEmits<{ close: [] }>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { name: permission?.name ?? '', return_to: returnTo },
    schema: permissionSchema,
});

const failure = shallowRef<string | null>(null);
const failures = formFailureHandlers((message) => {
    failure.value = message;
});

const onSubmit = (): void => {
    failure.value = null;
    submit(() => {
        const options = { preserveScroll: true, onSuccess: () => emit('close'), ...failures };

        if (permission) {
            form.put(accessControlUrls.permission(permission.uuid), options);

            return;
        }

        form.post(accessControlUrls.permissions, options);
    });
};
</script>

<template>
    <FormDialog
        :failure="failure"
        :open="true"
        :title="permission ? 'Rename permission' : 'New permission'"
        :description="
            permission
                ? 'Assignments are stored by id, so a rename keeps every role and user grant.'
                : 'Custom permissions start unassigned. Add them to a role from the role screen.'
        "
        :errors="errors"
        :processing="form.processing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :submit-label="permission ? 'Save name' : 'Create permission'"
        :submit-disabled="!form.isDirty"
        content-class="sm:max-w-md"
        @update:open="(next) => !next && emit('close')"
        @submit="onSubmit"
    >
        <TextField
            label="Permission name"
            name="name"
            hint="Example: APPROVE_CLAIM. Uppercase letters, digits and underscores."
            required
            maxlength="64"
            autocapitalize="characters"
            autofocus
            :disabled="form.processing"
            :model-value="form.name"
            :error="errors.name"
            @update:model-value="setField('name', $event.toUpperCase())"
            @blur="touch('name')"
        />
    </FormDialog>
</template>
