<script setup lang="ts">
import { RefreshCw } from '@lucide/vue';
import { Button } from '@/Components/ui/button';

const { resetting } = defineProps<{ resetting: boolean }>();
const emit = defineEmits<{ reset: [] }>();
</script>

<template>
    <Button variant="outline" size="toolbar" :disabled="resetting" @click="emit('reset')">
        <RefreshCw
            class="size-3.5"
            :class="resetting && 'animate-spin motion-reduce:animate-none'"
            aria-hidden="true"
        />
        Flush cache
    </Button>
</template>
