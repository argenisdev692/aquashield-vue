<script setup lang="ts">
/**
 * The numbered steps of a claim screen. A step already reached is a button back
 * to it; the ones ahead open through Continue, which checks the current step.
 */
import { AlertCircle, Check } from '@lucide/vue';
import { cn } from '@/lib/utils';

const {
    steps,
    label,
    current,
    reached,
    failed = undefined,
} = defineProps<{
    steps: ReadonlyArray<{ id: string; label: string }>;
    /** Names the navigation, for example "Claim steps". */
    label: string;
    current: number;
    /** The furthest step reached so far. */
    reached: number;
    /** Steps holding a field the server refused. */
    failed?: ReadonlySet<string>;
}>();

const emit = defineEmits<{ select: [index: number] }>();

const isWrong = (id: string): boolean => failed?.has(id) ?? false;
const isDone = (index: number): boolean => index < reached && index !== current;

const circle = (id: string, index: number): string => {
    if (isWrong(id)) {
        return 'border-aq-danger bg-aq-danger/10 text-aq-danger-strong';
    }

    if (index === current) {
        return 'border-aq-action bg-aq-action text-aq-action-ink ring-4 ring-aq-accent/30';
    }

    return isDone(index)
        ? 'border-aq-accent-text bg-aq-accent/15 text-aq-accent-text'
        : 'border-surface-300 bg-surface-0 text-surface-600 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-300';
};
</script>

<template>
    <nav :aria-label="label">
        <ol class="flex items-start">
            <li
                v-for="(step, index) in steps"
                :key="step.id"
                class="relative flex flex-1 justify-center"
            >
                <span
                    v-if="index > 0"
                    aria-hidden="true"
                    :class="
                        cn(
                            'absolute top-4 right-[calc(50%+1.25rem)] left-[calc(-50%+1.25rem)] h-0.5 rounded-full',
                            index <= reached
                                ? 'bg-aq-accent-deep'
                                : 'bg-surface-200 dark:bg-surface-700',
                        )
                    "
                />
                <button
                    type="button"
                    :disabled="index > reached"
                    :aria-current="index === current ? 'step' : undefined"
                    class="group focus-visible:outline-aq-focus flex flex-col items-center gap-1.5 rounded-lg px-1 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default motion-reduce:transition-none"
                    @click="emit('select', index)"
                >
                    <span
                        aria-hidden="true"
                        :class="
                            cn(
                                'grid size-9 place-items-center rounded-full border text-sm font-bold',
                                circle(step.id, index),
                            )
                        "
                    >
                        <AlertCircle v-if="isWrong(step.id)" class="size-4" />
                        <Check v-else-if="isDone(index)" class="size-4" />
                        <template v-else>{{ index + 1 }}</template>
                    </span>
                    <span
                        :class="
                            cn(
                                'text-xs sm:text-sm',
                                index === current
                                    ? 'text-aq-accent-text font-bold'
                                    : 'text-surface-700 dark:text-surface-200 sr-only sm:not-sr-only',
                                index !== current && (isDone(index) ? 'font-bold' : 'font-medium'),
                            )
                        "
                    >
                        {{ step.label }}
                    </span>
                    <span v-if="isWrong(step.id)" class="sr-only">has errors</span>
                </button>
            </li>
        </ol>
    </nav>
</template>
