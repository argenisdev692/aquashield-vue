<script setup lang="ts">
/** Fields and strength meter for `/user/password`; the page owns the form. */
import { computed } from 'vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/auth';
import type { FormErrorMap } from '@/lib/forms';
import { cn } from '@/lib/utils';
import type { UpdatePasswordForm } from '@/Modules/Users/schemas/profileSettings';

const { values, errors } = defineProps<{
    values: UpdatePasswordForm;
    errors: FormErrorMap;
    submitAttempts: number;
}>();

const emit = defineEmits<{
    change: [field: keyof UpdatePasswordForm, value: string];
    blur: [field: keyof UpdatePasswordForm];
}>();

const score = computed(() => {
    const value = values.password;

    if (value === '') {
        return 0;
    }

    return Math.min(
        4,
        [
            value.length >= PASSWORD_MIN_LENGTH,
            /[a-z]/.test(value) && /[A-Z]/.test(value),
            /\d/.test(value),
            /[^A-Za-z0-9]/.test(value),
        ].filter(Boolean).length,
    );
});

const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

const barTone = (step: number): string => {
    if (step > score.value) {
        return 'bg-surface-200 dark:bg-surface-700';
    }

    if (score.value >= 3) {
        return 'bg-aq-success';
    }

    return score.value === 2 ? 'bg-aq-warning' : 'bg-aq-danger';
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <FormErrorSummary
            :errors="errors"
            :labels="{
                current_password: 'Current password',
                password: 'New password',
                password_confirmation: 'Confirm new password',
            }"
            :submit-attempts="submitAttempts"
        />
        <PasswordField
            label="Current password"
            name="current_password"
            required
            autocomplete="current-password"
            :model-value="values.current_password"
            :error="errors.current_password"
            @update:model-value="emit('change', 'current_password', $event)"
            @blur="emit('blur', 'current_password')"
        />
        <PasswordField
            label="New password"
            name="password"
            required
            autocomplete="new-password"
            :minlength="PASSWORD_MIN_LENGTH"
            :maxlength="PASSWORD_MAX_LENGTH"
            :hint="PASSWORD_HINT"
            :model-value="values.password"
            :error="errors.password"
            @update:model-value="emit('change', 'password', $event)"
            @blur="emit('blur', 'password')"
        />
        <div class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2" aria-hidden="true">
                <span
                    v-for="step in 4"
                    :key="step"
                    :class="
                        cn(
                            'h-1.5 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none',
                            barTone(step),
                        )
                    "
                />
            </div>
            <p class="text-surface-600 dark:text-surface-300 text-xs" aria-live="polite">
                Password strength: <span class="font-medium">{{ LABELS[score] }}</span>
            </p>
        </div>
        <PasswordField
            label="Confirm new password"
            name="password_confirmation"
            required
            autocomplete="new-password"
            :minlength="PASSWORD_MIN_LENGTH"
            :maxlength="PASSWORD_MAX_LENGTH"
            :model-value="values.password_confirmation"
            :error="errors.password_confirmation"
            @update:model-value="emit('change', 'password_confirmation', $event)"
            @blur="emit('blur', 'password_confirmation')"
        />
    </div>
</template>
