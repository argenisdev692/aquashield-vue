<script setup lang="ts">
/** Always mounted, so the live region announces its first message too. */
import { cn } from '@/lib/utils';
import type { CatalogFieldAvailability } from '../composables/useCatalogAvailability';

const { id, value } = defineProps<{ id: string; value: CatalogFieldAvailability }>();

const TONE: Record<CatalogFieldAvailability['state'], string> = {
    idle: '',
    checking: 'text-surface-600 dark:text-surface-300',
    available: 'text-aq-success-strong',
    taken: 'text-aq-danger-strong',
    warning: 'text-aq-warning-strong',
    error: 'text-surface-600 dark:text-surface-300',
};
</script>

<template>
    <p :id="id" aria-live="polite" :class="cn('mt-1 text-xs empty:mt-0', TONE[value.state])">
        {{ value.message }}
    </p>
</template>
