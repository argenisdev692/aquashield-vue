<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { RadioGroupRoot } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const model = defineModel<string | number>();
</script>

<template>
    <RadioGroupRoot
        v-model="model"
        data-slot="radio-group"
        :class="cn('grid w-full gap-2', className)"
    >
        <slot />
    </RadioGroupRoot>
</template>
