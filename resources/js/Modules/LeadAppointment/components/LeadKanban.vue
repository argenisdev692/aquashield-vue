<script setup lang="ts">
/**
 * The server-grouped pipeline board, shared by the Leads board page and the
 * Dashboard. Columns arrive grouped and counted by the server; a drag or the
 * card's "Move to" menu posts the stage change and the server re-checks it.
 *
 * The menu is deliberately not a `<select>`: a closed select fires `change` on
 * every arrow key, which would move a lead while the user is still reading the
 * options (WCAG 3.2.2). The menu is also the keyboard and single-pointer
 * alternative to dragging (WCAG 2.5.7).
 *
 * Layouts: `scroll` keeps every stage at card width in a horizontal scroller;
 * `fit` stretches the four primary stages and lists the rest as counted links.
 */
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { useIntervalFn } from '@vueuse/core';
import { ArrowRightLeft, CalendarClock, MapPin, Phone } from '@lucide/vue';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { Tag } from '@/Components/ui/tag';
import { formatWallClockDateTime } from '@/lib/date';
import { buildTableUrl, type TableFilters } from '@/lib/table';
import { cn, humanize } from '@/lib/utils';
import { useLeadAppointmentInvalidator } from '../composables/useLeadAppointmentInvalidator';

type LeadCard = Modules.LeadAppointment.Application.Dtos.LeadCardData;
type LeadBoardColumn = Modules.LeadAppointment.Application.Dtos.LeadBoardColumnData;

const {
    columns,
    transitions,
    canUpdate,
    canView = true,
    errors = undefined,
    selectable = false,
    variant = 'scroll',
    scopeFilters = {},
    rangeFrom = '',
    rangeTo = '',
    disabled = false,
} = defineProps<{
    columns: LeadBoardColumn[];
    transitions: Record<string, string[]>;
    canUpdate: boolean;
    canView?: boolean;
    errors?: Record<string, string>;
    /** The card title emits `select` instead of navigating. */
    selectable?: boolean;
    variant?: 'scroll' | 'fit';
    /** Dashboard scope for the `fit` variant's "Other stages" links. */
    scopeFilters?: TableFilters;
    rangeFrom?: string;
    rangeTo?: string;
    /** Locks writes while the page is committing a period or scope visit. */
    disabled?: boolean;
}>();

const emit = defineEmits<{
    select: [lead: LeadCard];
    /** A stage write is in flight; the page locks visits that would cancel it. */
    movingChange: [moving: boolean];
}>();

const COLUMN_ACCENT: Record<string, string> = {
    new: 'bg-aq-accent',
    contacted: 'bg-aq-warning',
    qualified: 'bg-aq-warning',
    inspection_scheduled: 'bg-aq-success',
    won: 'bg-aq-success',
    lost: 'bg-aq-danger',
    nurture: 'bg-surface-400',
};

const FIT_PRIMARY: readonly string[] = ['new', 'contacted', 'qualified', 'won'];

const invalidate = useLeadAppointmentInvalidator();
const board = useTemplateRef('board');

const now = shallowRef(Date.now());
useIntervalFn(() => {
    now.value = Date.now();
}, 60_000);

const dragging = shallowRef<LeadCard | null>(null);
const overStatus = shallowRef<string | null>(null);
const movingUuid = shallowRef<string | null>(null);
const moveError = shallowRef<string | null>(null);
const announcement = shallowRef('');

watch(movingUuid, (uuid) => emit('movingChange', uuid !== null));
// An unmounted board must not leave the page locked.
onBeforeUnmount(() => emit('movingChange', false));

const visibleError = computed(() => moveError.value ?? errors?.status ?? null);

const primaryColumns = computed(() =>
    variant === 'fit'
        ? FIT_PRIMARY.flatMap((status) => columns.filter((column) => column.status === status))
        : columns,
);
const secondaryColumns = computed(() =>
    variant === 'fit' ? columns.filter((column) => !FIT_PRIMARY.includes(column.status)) : [],
);

const targetsOf = (card: LeadCard): string[] => transitions[card.status] ?? [];

const canMove = (card: LeadCard, status: string): boolean =>
    !disabled && canUpdate && targetsOf(card).includes(status);

const canDrop = (status: string): boolean =>
    dragging.value !== null && canMove(dragging.value, status);

/*
 * The moved card is destroyed in one column and created in another, which would
 * drop keyboard focus on <body>. After a menu move, put it back on the card, or
 * on the board when the card left the visible stages. Focus the user has since
 * placed elsewhere is kept, and a drag never moves focus.
 */
const restoreFocus = async (uuid: string): Promise<void> => {
    await nextTick();

    const active = document.activeElement;
    const lost =
        active === null || active === document.body || !document.body.contains(active as Node);

    if (!lost) {
        return;
    }

    const trigger = board.value?.querySelector<HTMLElement>(`[data-card="${CSS.escape(uuid)}"]`);

    (trigger ?? board.value)?.focus();
};

const move = (card: LeadCard, status: string, fromMenu = false): void => {
    if (!canMove(card, status) || card.status === status || movingUuid.value !== null) {
        return;
    }

    moveError.value = null;
    announcement.value = '';
    movingUuid.value = card.uuid;
    let moved = false;

    router.post(
        `/leads/${card.uuid}/status`,
        { status, note: null },
        {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                moved = true;
                announcement.value = `${card.full_name} moved to ${humanize(status)}.`;
                invalidate();
            },
            ...writeFailureHandlers((message) => {
                moveError.value = message;
            }),
            onError: (nextErrors) => {
                moveError.value = nextErrors.status ?? 'That stage change is not allowed.';
            },
            onFinish: () => {
                movingUuid.value = null;
                dragging.value = null;
                overStatus.value = null;

                if (moved && fromMenu) {
                    void restoreFocus(card.uuid);
                }
            },
        },
    );
};

const onDragStart = (event: DragEvent, card: LeadCard): void => {
    dragging.value = card;

    if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', card.uuid);
    }
};

const onDragEnd = (): void => {
    dragging.value = null;
    overStatus.value = null;
};

const onDragOver = (event: DragEvent, status: string): void => {
    if (!canDrop(status)) {
        return;
    }

    event.preventDefault();
    overStatus.value = status;

    if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
    }
};

const onDragLeave = (event: DragEvent, status: string): void => {
    const column = event.currentTarget as HTMLElement;

    if (column.contains(event.relatedTarget as Node | null)) {
        return;
    }

    if (overStatus.value === status) {
        overStatus.value = null;
    }
};

const onDrop = (status: string): void => {
    if (dragging.value !== null) {
        move(dragging.value, status);
    }
};

const ageInDays = (value: string | null): string => {
    if (value === null) {
        return '';
    }

    const created = new Date(value).getTime();

    if (Number.isNaN(created)) {
        return '';
    }

    const days = Math.max(0, Math.floor((now.value - created) / 86_400_000));

    return days === 0 ? 'today' : `${days}d`;
};

const placeOf = (card: LeadCard): string =>
    [card.city, card.state].filter(Boolean).join(', ') || humanize(card.region ?? '');

const inspectionLabel = (value: string): string =>
    formatWallClockDateTime(value, 'en-US', { dateStyle: 'medium', timeStyle: 'short' });

const stageTableUrl = (status: string): string => {
    const filters: TableFilters = { ...scopeFilters, status };

    if (rangeFrom !== '' && rangeTo !== '') {
        filters.date_from = rangeFrom;
        filters.date_to = rangeTo;
    }

    return buildTableUrl(
        '/leads',
        { page: 1, perPage: 15, search: '', sort: null, filters },
        { paginate: false },
    );
};

const titleClass =
    'text-surface-900 dark:text-surface-0 min-w-0 truncate text-start text-[13px] leading-snug font-semibold';
const titleLinkClass =
    'hover:text-aq-accent-text focus-visible:outline-aq-focus dark:hover:text-aq-accent-text transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2';
</script>

<template>
    <div class="flex flex-col gap-3">
        <p
            v-if="visibleError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ visibleError }}
        </p>
        <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

        <!-- Focusable so a keyboard user can scroll the pipeline (WCAG 2.1.1). -->
        <div
            ref="board"
            role="region"
            aria-label="Lead pipeline board"
            tabindex="0"
            class="aq-scroll-quiet focus-visible:outline-aq-focus flex gap-3 overflow-x-auto pb-3 transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <section
                v-for="column in primaryColumns"
                :key="column.status"
                :aria-label="`${column.label} stage`"
                :class="
                    cn(
                        'border-aq-content-line/80 bg-surface-100/60 flex flex-col rounded-xl border p-2 transition-colors duration-150 motion-reduce:transition-none dark:bg-transparent',
                        variant === 'fit' ? 'min-w-60 flex-1' : 'w-72 shrink-0',
                        overStatus === column.status &&
                            canDrop(column.status) &&
                            'border-aq-accent/60 bg-aq-accent/5 ring-aq-accent/30 dark:bg-aq-accent/5 ring-2',
                    )
                "
                @dragenter="onDragOver($event, column.status)"
                @dragover="onDragOver($event, column.status)"
                @dragleave="onDragLeave($event, column.status)"
                @drop.prevent="onDrop(column.status)"
            >
                <header class="flex items-center justify-between gap-2 px-1.5 pt-1 pb-2.5">
                    <div class="flex min-w-0 items-center gap-2">
                        <span
                            aria-hidden="true"
                            :class="
                                cn(
                                    'size-2 shrink-0 rounded-full',
                                    COLUMN_ACCENT[column.status] ?? 'bg-surface-400',
                                )
                            "
                        />
                        <h2
                            class="text-surface-900 dark:text-surface-0 truncate text-[13px] font-semibold"
                        >
                            {{ column.label }}
                        </h2>
                    </div>
                    <span
                        class="bg-surface-200/80 text-surface-600 dark:bg-surface-800 dark:text-surface-300 min-w-6 rounded-full px-1.5 py-px text-center text-xs font-semibold tabular-nums"
                    >
                        {{ column.total }}
                    </span>
                </header>

                <ol v-if="column.leads.length > 0" class="flex flex-col gap-2">
                    <li v-for="card in column.leads" :key="card.uuid">
                        <article
                            :draggable="canUpdate && !disabled"
                            :class="
                                cn(
                                    'bg-aq-card border-aq-content-line hover:border-aq-content-line-strong rounded-lg border p-3 shadow-sm transition-[opacity,box-shadow,border-color] duration-150 motion-reduce:transition-none',
                                    canUpdate && !disabled && 'cursor-grab active:cursor-grabbing',
                                    dragging?.uuid === card.uuid && 'opacity-40',
                                    card.is_emergency && 'border-s-aq-danger border-s-2',
                                    movingUuid === card.uuid && 'opacity-60',
                                )
                            "
                            @dragstart="onDragStart($event, card)"
                            @dragend="onDragEnd"
                        >
                            <div class="flex items-start justify-between gap-2">
                                <button
                                    v-if="selectable"
                                    type="button"
                                    :data-card="canUpdate ? undefined : card.uuid"
                                    :class="cn(titleClass, titleLinkClass)"
                                    @click="emit('select', card)"
                                >
                                    {{ card.full_name }}
                                </button>
                                <Link
                                    v-else-if="canView"
                                    :href="`/leads/${card.uuid}`"
                                    :class="cn(titleClass, titleLinkClass)"
                                >
                                    {{ card.full_name }}
                                </Link>
                                <span v-else :class="titleClass">{{ card.full_name }}</span>

                                <span class="flex shrink-0 items-center gap-1">
                                    <Tag
                                        v-if="card.is_spam"
                                        variant="outline"
                                        class="px-1.5 py-px text-xs"
                                    >
                                        Spam
                                    </Tag>
                                    <Tag
                                        v-if="card.is_emergency"
                                        variant="destructive"
                                        class="px-1.5 py-px text-xs"
                                    >
                                        Emergency
                                    </Tag>
                                </span>
                            </div>

                            <p
                                class="text-surface-600 dark:text-surface-300 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
                            >
                                <span class="inline-flex items-center gap-1">
                                    <Phone class="size-3" aria-hidden="true" />
                                    <span class="tabular-nums">{{ card.phone ?? 'No phone' }}</span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span class="inline-flex min-w-0 items-center gap-1">
                                    <MapPin class="size-3 shrink-0" aria-hidden="true" />
                                    <span class="truncate">{{ placeOf(card) }}</span>
                                </span>
                            </p>

                            <div class="mt-2.5 flex items-center justify-between gap-2">
                                <span
                                    class="bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300 inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium"
                                >
                                    <span
                                        aria-hidden="true"
                                        class="bg-aq-accent/70 size-1 shrink-0 rounded-full"
                                    />
                                    <span class="truncate">{{ humanize(card.source) }}</span>
                                </span>
                                <span
                                    class="text-surface-600 dark:text-surface-300 shrink-0 text-xs tabular-nums"
                                    :title="`Created ${ageInDays(card.created_at)}`"
                                >
                                    {{ ageInDays(card.created_at) }}
                                </span>
                            </div>

                            <p
                                v-if="card.inspection_at !== null"
                                class="border-aq-accent/15 bg-aq-accent/4 text-surface-700 dark:border-aq-accent/20 dark:bg-aq-accent/6 dark:text-surface-200 mt-2.5 flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium tabular-nums"
                            >
                                <CalendarClock
                                    class="text-aq-accent size-3 shrink-0"
                                    aria-hidden="true"
                                />
                                <span class="truncate">{{
                                    inspectionLabel(card.inspection_at)
                                }}</span>
                            </p>

                            <div
                                v-if="canUpdate && targetsOf(card).length > 0"
                                class="border-surface-100 dark:border-surface-800 mt-2.5 border-t pt-2"
                            >
                                <DropdownMenu>
                                    <DropdownMenuTrigger as-child>
                                        <button
                                            type="button"
                                            :data-card="card.uuid"
                                            :disabled="movingUuid !== null || disabled"
                                            class="bg-surface-50 text-surface-600 hover:bg-surface-100 focus-visible:outline-aq-focus dark:bg-surface-800/60 dark:text-surface-300 dark:hover:bg-surface-800 flex h-7 w-full items-center justify-between rounded-md px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 motion-reduce:transition-none"
                                        >
                                            <span>
                                                Move to…<span class="sr-only">
                                                    ({{ card.full_name }})</span
                                                >
                                            </span>
                                            <ArrowRightLeft class="size-3" aria-hidden="true" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start">
                                        <DropdownMenuItem
                                            v-for="status in targetsOf(card)"
                                            :key="status"
                                            @select="move(card, status, true)"
                                        >
                                            {{ humanize(status) }}
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </article>
                    </li>
                </ol>

                <p
                    v-else
                    class="border-aq-content-line/80 text-surface-600 dark:text-surface-300 rounded-lg border border-dashed px-3 py-6 text-center text-xs leading-relaxed"
                >
                    <template v-if="canDrop(column.status)">Drop a card here</template>
                    <template v-else>
                        <span class="dark:text-surface-200 block font-medium">
                            No leads in this stage
                        </span>
                        <span>
                            {{
                                canUpdate
                                    ? 'Drag a lead here when it moves forward.'
                                    : 'New leads will appear here.'
                            }}
                        </span>
                    </template>
                </p>

                <p
                    v-if="column.total > column.leads.length"
                    class="text-surface-600 dark:text-surface-300 px-2 pt-2 text-center text-xs"
                >
                    Showing the newest {{ column.leads.length }} of {{ column.total }}. Open the
                    table view to filter the rest.
                </p>
            </section>

            <section
                v-if="secondaryColumns.length > 0"
                aria-label="Other stages"
                class="border-aq-content-line/80 bg-surface-100/60 flex w-48 shrink-0 flex-col rounded-xl border p-2 dark:bg-transparent"
            >
                <h2
                    class="text-surface-900 dark:text-surface-0 px-1.5 pt-1 pb-2.5 text-[13px] font-semibold"
                >
                    Other stages
                </h2>
                <ul class="flex flex-col gap-1">
                    <li v-for="column in secondaryColumns" :key="column.status">
                        <Link
                            :href="stageTableUrl(column.status)"
                            class="text-surface-600 hover:bg-surface-0 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                        >
                            <span class="flex min-w-0 items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    :class="
                                        cn(
                                            'size-2 shrink-0 rounded-full',
                                            COLUMN_ACCENT[column.status] ?? 'bg-surface-400',
                                        )
                                    "
                                />
                                <span class="truncate">{{ column.label }}</span>
                            </span>
                            <span class="tabular-nums">{{ column.total }}</span>
                        </Link>
                    </li>
                </ul>
                <p class="text-surface-600 dark:text-surface-300 px-1.5 pt-2 text-xs">
                    Open a stage in the table view.
                </p>
            </section>
        </div>
    </div>
</template>
