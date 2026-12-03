<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Primitive, type PrimitiveProps } from 'reka-ui';
import { cn } from '@/lib/utils';
import { buttonVariants, type ButtonVariants } from '.';

interface Props extends PrimitiveProps {
    variant?: ButtonVariants['variant'];
    size?: ButtonVariants['size'];
    /** Native buttons default to `button`, so a toolbar never submits a form. */
    type?: 'button' | 'submit' | 'reset';
    class?: HTMLAttributes['class'];
}

const {
    as = 'button',
    asChild = false,
    variant = 'default',
    size = 'default',
    type = 'button',
    class: className = undefined,
} = defineProps<Props>();
</script>

<template>
    <Primitive
        data-slot="button"
        :as="as"
        :as-child="asChild"
        :type="as === 'button' && !asChild ? type : undefined"
        :class="cn(buttonVariants({ variant, size }), className)"
    >
        <slot />
    </Primitive>
</template>
