<script setup lang="ts">
/** Theme-aware shield; the one place the two image sources are chosen. */
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { compact = false, class: className = undefined } = defineProps<{
    /** 28px cut for the 72px rail; 32px everywhere else. */
    compact?: boolean;
    class?: HTMLAttributes['class'];
}>();

const size = compact ? 'size-7' : 'size-8';
</script>

<template>
    <span :class="cn('relative grid shrink-0 place-items-center', size, className)">
        <img
            src="/img/logo-mark-color.png"
            alt=""
            width="315"
            height="372"
            :class="cn('object-contain dark:hidden', size)"
        />
        <img
            src="/img/logo-mark.webp"
            alt=""
            width="358"
            height="402"
            :class="cn('hidden object-contain dark:block', size)"
        />
    </span>
</template>
