<script setup lang="ts">
/**
 * The signers a new property starts with: one place per role, so there is
 * nothing to add or reorder and no role can be chosen twice.
 */
import { computed, shallowRef, useId } from 'vue';
import { Button } from '@/Components/ui/button';
import CustomerPickerDialog from './CustomerPickerDialog.vue';
import {
    placesLeft,
    ROLE_LABELS,
    SIGNER_ROLES,
    type CustomerOption,
    type PropertyRole,
} from '../signers';

const {
    error = undefined,
    disabled = false,
    canCreateCustomer,
} = defineProps<{
    error?: string;
    disabled?: boolean;
    canCreateCustomer: boolean;
}>();

const chosen = defineModel<Partial<Record<PropertyRole, CustomerOption>>>({ required: true });

const picking = shallowRef<PropertyRole | null>(null);
const errorId = useId();
const taken = computed(() => Object.values(chosen.value).map((option) => String(option.value)));

const onPick = (option: CustomerOption): void => {
    if (picking.value !== null) {
        chosen.value = { ...chosen.value, [picking.value]: option };
        picking.value = null;
    }
};

const remove = (role: PropertyRole): void => {
    const next = { ...chosen.value };
    delete next[role];
    chosen.value = next;
};
</script>

<template>
    <p role="status" class="text-surface-600 dark:text-surface-300 mb-3 text-sm">
        {{ placesLeft(taken.length) }}. Minimum 1 (the owner), maximum {{ SIGNER_ROLES.length }}.
    </p>
    <ul class="flex flex-col gap-3" data-field="customers">
        <li
            v-for="role in SIGNER_ROLES"
            :key="role"
            class="border-aq-shell-line flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
        >
            <span class="min-w-0">
                <span class="text-surface-600 dark:text-surface-300 block text-xs font-semibold">
                    {{ ROLE_LABELS[role] }}{{ role === 'owner' ? ' (required)' : ' (optional)' }}
                </span>
                <span
                    class="text-surface-900 dark:text-surface-0 block text-sm font-medium wrap-break-word"
                >
                    {{ chosen[role]?.label ?? 'Nobody yet' }}
                </span>
            </span>
            <span class="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    :disabled="disabled"
                    :aria-label="`${chosen[role] ? 'Change' : 'Choose'} ${ROLE_LABELS[role].toLowerCase()}`"
                    :aria-invalid="role === 'owner' && error ? true : undefined"
                    :aria-describedby="role === 'owner' && error ? errorId : undefined"
                    @click="picking = role"
                >
                    {{ chosen[role] ? 'Change' : 'Choose' }}
                </Button>
                <Button
                    v-if="chosen[role]"
                    variant="ghost"
                    size="sm"
                    :disabled="disabled"
                    :aria-label="`Remove ${ROLE_LABELS[role].toLowerCase()}`"
                    @click="remove(role)"
                >
                    Remove
                </Button>
            </span>
        </li>
    </ul>
    <p v-if="error" :id="errorId" role="alert" class="text-aq-danger-strong mt-2 text-sm">
        {{ error }}
    </p>

    <CustomerPickerDialog
        v-if="picking"
        :title="`Choose ${ROLE_LABELS[picking].toLowerCase()}`"
        :excluded="taken"
        :can-create-customer="canCreateCustomer"
        @pick="onPick"
        @close="picking = null"
    />
</template>
