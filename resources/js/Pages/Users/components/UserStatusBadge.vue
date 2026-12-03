<script setup lang="ts">
/** The staff lifecycle state; the label is always rendered, never colour alone. */
import { computed } from 'vue';
import { Tag, type TagVariant } from '@/Components/ui/tag';

const { status, label = undefined } = defineProps<{ status: string; label?: string }>();

const KNOWN: Record<Modules.Users.Enums.UserStatus, { variant: TagVariant; label: string }> = {
    active: { variant: 'success', label: 'Active' },
    invited: { variant: 'warning', label: 'Invited' },
    suspended: { variant: 'destructive', label: 'Suspended' },
};

const known = computed(() =>
    status === 'active' || status === 'invited' || status === 'suspended' ? KNOWN[status] : null,
);
</script>

<template>
    <Tag :variant="known?.variant ?? 'outline'" class="tracking-normal normal-case">
        {{ label ?? known?.label ?? status }}
    </Tag>
</template>
