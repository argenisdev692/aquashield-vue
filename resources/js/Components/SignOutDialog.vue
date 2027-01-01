<script setup lang="ts">
/** Asks before ending the session: one stray click must not sign anyone out. */
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import { useLogout } from '@/lib/auth';

const { finalFocus = undefined } = defineProps<{
    /** Where focus returns on close; without it, it stays on the page. */
    finalFocus?: () => HTMLElement | null;
}>();

const open = defineModel<boolean>('open', { required: true });
const logout = useLogout();

// The closing dialog can still take a second click: post once.
const signOut = (): void => {
    if (open.value) {
        open.value = false;
        logout();
    }
};
</script>

<template>
    <CrudDialog
        v-model:open="open"
        title="Sign out?"
        description="This ends your session on this device."
        confirm-label="Sign out"
        :final-focus="finalFocus"
        @confirm="signOut"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            You will need to sign in again to continue.
        </p>
    </CrudDialog>
</template>
