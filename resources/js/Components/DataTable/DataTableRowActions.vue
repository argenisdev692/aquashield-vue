<script lang="ts">
import type { Component } from 'vue';

/**
 * A row action is either navigation (`href`, a real link so the browser can open
 * it in a new tab) or an in-page command (`onSelect`).
 */
export type DataTableRowAction = {
    label: string;
    icon?: Component;
    destructive?: boolean;
} & ({ href: string; onSelect?: never } | { onSelect: () => void; href?: never });
</script>

<script setup lang="ts">
/** Per-row menu; Reka UI owns focus, Escape and keyboard navigation. */
import { Link } from '@inertiajs/vue3';
import { MoreVertical } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';

const { actions, label = 'Open row actions' } = defineProps<{
    actions: readonly DataTableRowAction[];
    /** Accessible name for the icon-only trigger. */
    label?: string;
}>();

const DESTRUCTIVE =
    'text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive';
</script>

<template>
    <DropdownMenu v-if="actions.length > 0">
        <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon-sm" :aria-label="label">
                <MoreVertical class="size-4" aria-hidden="true" />
            </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
            <template v-for="action in actions" :key="action.label">
                <DropdownMenuItem
                    v-if="action.href !== undefined"
                    as-child
                    :class="action.destructive ? DESTRUCTIVE : undefined"
                >
                    <Link :href="action.href">
                        <component
                            :is="action.icon"
                            v-if="action.icon"
                            class="size-4"
                            aria-hidden="true"
                        />
                        {{ action.label }}
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                    v-else
                    :class="action.destructive ? DESTRUCTIVE : undefined"
                    @select="action.onSelect()"
                >
                    <component
                        :is="action.icon"
                        v-if="action.icon"
                        class="size-4"
                        aria-hidden="true"
                    />
                    {{ action.label }}
                </DropdownMenuItem>
            </template>
        </DropdownMenuContent>
    </DropdownMenu>
</template>
