<script setup lang="ts">
/**
 * The path of a claim from agreement to closing. The agreement, the scope sheet,
 * the estimate and the invoice are recorded today; the later stages show their
 * name until their modules exist.
 */
import { computed, type Component } from 'vue';
import {
    Check,
    CheckCheck,
    Clock,
    CreditCard,
    FileText,
    ReceiptText,
    Ruler,
    Wrench,
} from '@lucide/vue';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import { ICON_STROKE } from '../definitions';
import ClaimSection from './ClaimSection.vue';

interface Stage {
    label: string;
    icon: Component;
    /** What is known about the stage, or nothing while it is not tracked. */
    note?: string;
    done?: boolean;
}

const {
    agreementReady,
    scopeSheetRegisteredAt = null,
    estimateCount = null,
    estimateApproved = false,
    invoiceCount = null,
    invoiceIssued = false,
} = defineProps<{
    agreementReady: boolean;
    scopeSheetRegisteredAt?: string | null;
    /** Null when this person may not see the claim's estimates. */
    estimateCount?: number | null;
    estimateApproved?: boolean;
    /** Null when this person may not see the claim's invoices. */
    invoiceCount?: number | null;
    invoiceIssued?: boolean;
}>();

/** Where a counted stage stands; `done` is its word once it is settled. */
const countedNote = (count: number | null, settled: boolean, done: string): string => {
    if (count === null) {
        return 'Not available';
    }

    if (settled) {
        return done;
    }

    return count === 0 ? 'Pending' : 'In progress';
};

const stages = computed<Stage[]>(() => [
    {
        label: 'Claim agreement',
        icon: FileText,
        note: agreementReady ? 'Ready' : 'Pending',
        done: agreementReady,
    },
    {
        label: 'Scope sheet',
        icon: Ruler,
        note: scopeSheetRegisteredAt === null ? undefined : formatDateTime(scopeSheetRegisteredAt),
        done: scopeSheetRegisteredAt !== null,
    },
    {
        label: 'Estimate',
        icon: ReceiptText,
        note: countedNote(estimateCount, estimateApproved, 'Approved'),
        done: estimateApproved,
    },
    {
        label: 'Invoice',
        icon: FileText,
        note: countedNote(invoiceCount, invoiceIssued, 'Issued'),
        done: invoiceIssued,
    },
    { label: 'Payment', icon: CreditCard },
    { label: 'Work in progress', icon: Wrench },
    { label: 'Claim closed', icon: CheckCheck },
]);

const circle = (stage: Stage): string => {
    if (stage.done) {
        return 'border-aq-action bg-aq-action text-aq-action-ink';
    }

    return stage.note === undefined
        ? 'border-surface-300 text-surface-900 dark:border-surface-700 dark:text-surface-0'
        : 'border-2 border-aq-accent-text text-aq-accent-text ring-3 ring-aq-accent/30';
};
</script>

<template>
    <ClaimSection :icon="Clock" title="Claim progress">
        <ol class="flex gap-2 overflow-x-auto pb-1">
            <li
                v-for="(stage, index) in stages"
                :key="stage.label"
                class="relative flex min-w-28 flex-1 flex-col items-center gap-1 text-center"
            >
                <span
                    v-if="index > 0"
                    aria-hidden="true"
                    :class="
                        cn(
                            'absolute top-4 right-[calc(50%+1.25rem)] left-[calc(-50%+1.25rem)] h-0.5 rounded-full',
                            stages[index - 1]?.done
                                ? 'bg-aq-accent-deep'
                                : 'bg-surface-200 dark:bg-surface-700',
                        )
                    "
                />
                <span
                    aria-hidden="true"
                    :class="cn('grid size-9 place-items-center rounded-full border', circle(stage))"
                >
                    <component
                        :is="stage.done ? Check : stage.icon"
                        class="size-4"
                        :stroke-width="ICON_STROKE"
                    />
                </span>
                <span class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    {{ stage.label }}
                </span>
                <span class="text-surface-600 dark:text-surface-300 text-xs">
                    {{ stage.note ?? 'Coming soon' }}
                </span>
            </li>
        </ol>
    </ClaimSection>
</template>
