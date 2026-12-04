<script lang="ts">
export interface InboxItem {
    id: string;
    title: string;
    body?: string;
    /** Pre-formatted relative time. */
    time: string;
    href?: string;
    unread?: boolean;
}
</script>

<script setup lang="ts">
/** One header popover: a badge, the latest records and a link to the full list. */
import { computed, shallowRef } from 'vue';
import { Link } from '@inertiajs/vue3';
import { Bell, Inbox } from '@lucide/vue';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/Components/ui/popover';
import { cn } from '@/lib/utils';

const {
    kind,
    items = [],
    count = 0,
    footer = undefined,
} = defineProps<{
    kind: 'leads' | 'contacts';
    items?: readonly InboxItem[];
    /** The total waiting, which can exceed the items listed. */
    count?: number;
    footer?: { label: string; href: string };
}>();

const COPY = {
    leads: {
        label: 'New leads',
        icon: Bell,
        countWord: 'new',
        emptyTitle: 'No new leads',
        emptyBody: 'Leads still in the New stage appear here.',
    },
    contacts: {
        label: 'Contact inbox',
        icon: Inbox,
        countWord: 'unread',
        emptyTitle: 'No unread messages',
        emptyBody: 'Messages from the website contact form appear here.',
    },
} as const;

const open = shallowRef(false);
const copy = computed(() => COPY[kind]);
</script>

<template>
    <Popover v-model:open="open">
        <PopoverTrigger
            type="button"
            class="text-surface-600 hover:bg-surface-100 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 relative grid size-9 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            :aria-label="count > 0 ? `${copy.label}, ${count} ${copy.countWord}` : copy.label"
        >
            <component :is="copy.icon" class="size-4" aria-hidden="true" />
            <span
                v-if="count > 0"
                class="bg-aq-accent text-aq-void absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center px-0.5 rounded-full text-xs font-semibold"
                aria-hidden="true"
            >
                {{ count > 9 ? '9+' : count }}
            </span>
        </PopoverTrigger>

        <PopoverContent align="end" class="w-[min(20rem,calc(100vw-2rem))] p-0">
            <div class="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
                <PopoverTitle class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    {{ copy.label }}
                </PopoverTitle>
                <span v-if="count > 0" class="text-surface-500 dark:text-surface-300 text-xs">
                    {{ count }}
                </span>
            </div>

            <ul v-if="items.length > 0" class="max-h-80 overflow-y-auto px-2 pb-2">
                <li v-for="item in items" :key="item.id">
                    <!-- Without a destination the row is not interactive. -->
                    <component
                        :is="item.href ? Link : 'div'"
                        :href="item.href"
                        :class="
                            cn(
                                'flex gap-3 rounded-lg px-2 py-2',
                                item.href &&
                                    'hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer transition-colors duration-150 motion-reduce:transition-none',
                            )
                        "
                        @click="item.href && (open = false)"
                    >
                        <span
                            :class="
                                cn(
                                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                                    item.unread
                                        ? 'bg-aq-accent'
                                        : 'bg-surface-300 dark:bg-surface-600',
                                )
                            "
                            aria-hidden="true"
                        />
                        <span class="min-w-0">
                            <span
                                class="text-surface-900 dark:text-surface-0 block truncate text-sm font-medium"
                            >
                                {{ item.title }}
                            </span>
                            <span
                                v-if="item.body"
                                class="text-surface-500 dark:text-surface-300 mt-0.5 block text-xs leading-relaxed"
                            >
                                {{ item.body }}
                            </span>
                            <span class="text-surface-500 dark:text-surface-300 mt-1 block text-xs">
                                {{ item.time }}
                            </span>
                        </span>
                    </component>
                </li>
            </ul>
            <div
                v-else
                class="border-surface-300 dark:border-surface-700 mx-2 mb-2 rounded-lg border border-dashed px-4 py-6 text-center"
            >
                <span
                    class="bg-surface-100 text-surface-500 dark:bg-surface-800 dark:text-surface-300 mx-auto grid size-9 place-items-center rounded-full"
                >
                    <component :is="copy.icon" class="size-3.5" aria-hidden="true" />
                </span>
                <p class="text-surface-900 dark:text-surface-0 mt-3 text-sm font-medium">
                    {{ copy.emptyTitle }}
                </p>
                <p class="text-surface-500 dark:text-surface-300 mt-1 text-xs leading-relaxed">
                    {{ copy.emptyBody }}
                </p>
            </div>
            <div v-if="footer" class="border-aq-content-line border-t p-2">
                <Link
                    :href="footer.href"
                    class="text-surface-900 hover:bg-surface-100 focus-visible:outline-aq-focus dark:text-surface-0 dark:hover:bg-surface-800 block rounded-lg px-2 py-2 text-center text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="open = false"
                >
                    {{ footer.label }}
                </Link>
            </div>
        </PopoverContent>
    </Popover>
</template>
