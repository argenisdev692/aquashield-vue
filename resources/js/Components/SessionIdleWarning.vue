<script setup lang="ts">
/**
 * Idle-session dialog. The timer and transport live in `useIdleSession`.
 *
 * Escape and outside presses are ignored on purpose: the two exits are "keep"
 * and "sign out", and doing nothing ends in the second one.
 */
import { computed } from 'vue';
import { TriangleAlert } from '@lucide/vue';
import { useIdleSession } from '@/Modules/Auth/composables/useIdleSession';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';

const {
    warnAfterSeconds = 300,
    graceSeconds = 60,
    keepAliveEndpoint = '/auth/keep-alive',
    logoutEndpoint = '/logout',
} = defineProps<{
    warnAfterSeconds?: number;
    graceSeconds?: number;
    keepAliveEndpoint?: string;
    logoutEndpoint?: string;
}>();

// The policy is fixed for the life of a session, so it is read once.
const { visible, remainingSeconds, keeping, keepError, keepSession, logout } = useIdleSession({
    warnAfterSeconds,
    graceSeconds,
    keepAliveEndpoint,
    logoutEndpoint,
});

const remaining = computed(
    () =>
        `${Math.floor(remainingSeconds.value / 60)}:${String(remainingSeconds.value % 60).padStart(2, '0')}`,
);
</script>

<template>
    <Dialog :open="visible">
        <DialogContent
            role="alertdialog"
            aria-modal="true"
            data-session-idle
            :show-close-button="false"
            overlay-class="bg-aq-overlay/50 backdrop-blur-sm z-[60]"
            class="z-[60] sm:max-w-md"
            @escape-key-down.prevent
            @pointer-down-outside.prevent
            @interact-outside.prevent
        >
            <DialogHeader>
                <div class="flex items-start gap-3">
                    <TriangleAlert
                        class="text-destructive mt-0.5 size-5 shrink-0"
                        aria-hidden="true"
                    />
                    <div class="flex flex-col gap-2">
                        <DialogTitle class="text-sm font-semibold">
                            Your session will expire soon
                        </DialogTitle>
                        <DialogDescription class="text-xs">
                            You'll be logged out automatically due to inactivity. Signing out in
                            {{ remaining }} unless you keep the session alive.
                        </DialogDescription>
                    </div>
                </div>
            </DialogHeader>

            <p v-if="keepError" role="alert" class="text-aq-danger-strong text-xs font-medium">
                {{ keepError }}
            </p>

            <div class="flex items-center justify-between gap-2 pt-2">
                <Button :disabled="keeping" @click="keepSession">
                    {{ keeping ? 'Keeping alive…' : 'Keep working' }}
                </Button>
                <Button variant="outline" @click="logout">Sign out</Button>
            </div>
        </DialogContent>
    </Dialog>
</template>
