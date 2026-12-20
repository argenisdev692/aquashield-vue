<script setup lang="ts">
/**
 * The one navigation list, rendered by the desktop rail and the mobile drawer.
 *
 * Section headings are disclosures (`<button aria-expanded>` controlling a
 * list). A section opens while it owns the current route, because it is marked
 * `defaultOpen`, or because the user left it open. Active state is never colour
 * only: accent bar, tinted and outlined row (`data-active`, styled by
 * `.aq-rail-item`) and `aria-current="page"`.
 */
import { computed, useId } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ChevronDown } from '@lucide/vue';
import {
    isActivePath,
    jumpToSection,
    sectionId,
    type NavGroup,
    type NavItem,
} from '@/lib/navigation';
import { useSidebarSections } from '@/lib/theme';
import { cn } from '@/lib/utils';
import NavCountBadge from '@/Components/NavCountBadge.vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/Components/ui/tooltip';

const {
    groups,
    currentPath,
    collapsed = false,
    badges = {},
} = defineProps<{
    groups: readonly NavGroup[];
    currentPath: string;
    collapsed?: boolean;
    /** Unread counts keyed by destination `href`; zero shows nothing. */
    badges?: Readonly<Record<string, number>>;
}>();

/** Fired after a destination is picked, so the drawer can close. */
const emit = defineEmits<{ navigate: [] }>();

const baseId = useId();
const { sectionOverrides, setSectionOpen } = useSidebarSections();

const active = (href: string): boolean => isActivePath(currentPath, href);

const sections = computed(() =>
    groups.map((group, index) => {
        const collapsible = group.label !== undefined && group.items.length > 1;
        const hasActiveItem = group.items.some((item) => active(item.href));

        return {
            label: group.label,
            items: group.items,
            unread: group.items.reduce((total, item) => total + (badges[item.href] ?? 0), 0),
            panelId: `${baseId}-section-${index}`,
            collapsible,
            hasActiveItem,
            // The icon rail has no room for a heading, so everything stays open.
            open:
                collapsed ||
                !collapsible ||
                (sectionOverrides.value[group.label ?? ''] ??
                    (hasActiveItem || group.defaultOpen === true)),
        };
    }),
);

const onActivate = (item: NavItem, event: MouseEvent): void => {
    if (item.anchor) {
        event.preventDefault();
        jumpToSection(sectionId(item.href));
    }

    emit('navigate');
};

const rowClass = (item: NavItem): string =>
    cn(
        'aq-rail-item group focus-visible:outline-aq-focus relative flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
        collapsed ? 'justify-center px-0' : 'px-2.5',
        active(item.href)
            ? 'text-surface-900 dark:text-surface-0'
            : 'text-surface-600 hover:text-surface-900 dark:text-surface-300 dark:hover:text-surface-0',
    );
</script>

<template>
    <nav aria-label="Primary" class="flex flex-col gap-3">
        <div v-for="(section, index) in sections" :key="section.label ?? `group-${index}`">
            <button
                v-if="section.label !== undefined && section.collapsible && !collapsed"
                type="button"
                :aria-expanded="section.open"
                :aria-controls="section.panelId"
                class="aq-rail-item text-surface-600 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:text-surface-0 mb-0.5 flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="setSectionOpen(section.label, !section.open)"
            >
                <span>{{ section.label }}</span>
                <!-- A folded section must not hide that something is waiting. -->
                <NavCountBadge
                    v-if="!section.open && section.unread > 0"
                    :count="section.unread"
                    class="ms-auto"
                />
                <ChevronDown
                    :class="
                        cn(
                            'size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
                            !section.open && '-rotate-90',
                            section.hasActiveItem &&
                                !section.open &&
                                'text-aq-accent-deep dark:text-aq-accent',
                        )
                    "
                    aria-hidden="true"
                />
            </button>
            <p
                v-else-if="section.label !== undefined"
                :class="
                    cn(
                        'text-surface-600 dark:text-surface-300 px-2.5 pb-1.5 text-xs font-semibold tracking-[0.16em] uppercase',
                        collapsed && 'sr-only',
                    )
                "
            >
                {{ section.label }}
            </p>

            <!-- Always rendered, so `aria-controls` never dangles. -->
            <div :id="section.panelId">
                <ul
                    v-if="section.open"
                    :class="
                        cn(
                            'flex flex-col gap-0.5',
                            section.collapsible && !collapsed && 'aq-rail-submenu',
                            section.collapsible &&
                                !collapsed &&
                                'animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none',
                        )
                    "
                >
                    <li v-for="item in section.items" :key="item.href" class="list-none">
                        <Tooltip :disabled="!collapsed">
                            <TooltipTrigger as-child>
                                <component
                                    :is="item.anchor ? 'a' : Link"
                                    :href="item.href"
                                    :aria-current="
                                        !item.anchor && active(item.href) ? 'page' : undefined
                                    "
                                    :data-active="active(item.href) || undefined"
                                    :class="rowClass(item)"
                                    @click="onActivate(item, $event)"
                                >
                                    <span
                                        v-if="active(item.href)"
                                        aria-hidden="true"
                                        class="aq-nav-indicator bg-aq-accent absolute inset-y-1.5 start-0 w-0.5 rounded-full"
                                    />
                                    <component
                                        :is="item.icon"
                                        :class="
                                            cn(
                                                'size-4 shrink-0',
                                                active(item.href)
                                                    ? 'text-aq-accent-deep dark:text-aq-accent'
                                                    : 'text-surface-500 dark:text-surface-300',
                                            )
                                        "
                                        aria-hidden="true"
                                    />
                                    <span :class="collapsed ? 'sr-only' : 'truncate'">
                                        {{ item.label }}
                                    </span>
                                    <NavCountBadge
                                        v-if="(badges[item.href] ?? 0) > 0"
                                        :count="badges[item.href] ?? 0"
                                        :class="collapsed ? 'absolute end-1 top-0.5' : 'ms-auto'"
                                    />
                                </component>
                            </TooltipTrigger>
                            <TooltipContent v-if="collapsed" side="right">
                                {{ item.label }}
                            </TooltipContent>
                        </Tooltip>
                    </li>
                </ul>
            </div>
        </div>
    </nav>
</template>
