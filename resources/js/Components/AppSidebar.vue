<script setup lang="ts">
/**
 * Primary navigation rail plus the mobile drawer. Both are dark in both themes,
 * with water at the foot and no dividing lines (`.aq-rail` in globals.css).
 */
import { computed, nextTick, onMounted, useId, useTemplateRef, watch } from 'vue';
import { usePage } from '@inertiajs/vue3';
import BrandLockup from '@/Components/BrandLockup.vue';
import CollapseControl from '@/Components/CollapseControl.vue';
import SidebarAccountFooter from '@/Components/SidebarAccountFooter.vue';
import SidebarNav from '@/Components/SidebarNav.vue';
import SidebarWater from '@/Components/SidebarWater.vue';
import { Sheet, SheetContent, SheetTitle } from '@/Components/ui/sheet';
import { CONTACT_INBOX_PATH, groupedPrimaryNav } from '@/lib/navigation';
import { railScroll, useSidebar } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useUnreadContacts } from '@/Modules/ContactSupport/composables/useUnreadContacts';

const { currentPath, panelId } = defineProps<{
    currentPath: string;
    /** The id the header trigger points at with `aria-controls`. */
    panelId: string;
}>();

const open = defineModel<boolean>('open', { required: true });

const page = usePage();
const { collapsed, toggleCollapsed, isDesktop } = useSidebar();
const railId = useId();

const groups = computed(() =>
    groupedPrimaryNav(page.props.authPermissions ?? [], {
        manageStaff: page.props.canManageStaff === true,
        manageAccess: page.props.canManageAccess === true,
    }),
);

const { count: unreadContacts } = useUnreadContacts();
const badges = computed(() => ({ [CONTACT_INBOX_PATH]: unreadContacts.value }));

const closeDrawer = (): void => {
    if (!isDesktop.value) {
        open.value = false;
    }
};

const rail = useTemplateRef<HTMLElement>('rail');
const scroller = useTemplateRef<HTMLElement>('scroller');

onMounted(() => {
    if (scroller.value) {
        railScroll.restore(scroller.value);
    }
});

const keepScroll = (event: Event): void => railScroll.save(event.currentTarget as HTMLElement);

/*
 * The two states render different buttons, so the pressed one is gone after the
 * toggle and focus would fall to `<body>`. Only a toggle made here moves focus.
 */
const toggle = async (): Promise<void> => {
    toggleCollapsed();
    await nextTick();
    rail.value?.querySelector<HTMLElement>('[aria-expanded][aria-controls]')?.focus();
};

// Crossing to desktop with the drawer open would leave a modal over the rail.
watch([() => currentPath, isDesktop], () => {
    open.value = false;
});
</script>

<template>
    <aside
        :id="railId"
        ref="rail"
        aria-label="Main navigation"
        :class="
            cn(
                'aq-rail dark sticky top-0 isolate hidden h-dvh shrink-0 flex-col shadow-(--aq-shadow-rail) transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex',
                collapsed ? 'w-18' : 'w-64',
            )
        "
    >
        <div
            :class="
                cn(
                    'flex h-16 shrink-0 items-center',
                    collapsed ? 'justify-center px-2' : 'gap-2 px-3',
                )
            "
        >
            <BrandLockup v-if="!collapsed" class="min-w-0 flex-1" />
            <CollapseControl :collapsed="collapsed" :controls="railId" @toggle="toggle" />
        </div>

        <div
            ref="scroller"
            class="aq-scroll-quiet min-h-0 flex-1 overflow-y-auto p-3"
            @scroll.passive="keepScroll"
        >
            <SidebarNav
                :groups="groups"
                :current-path="currentPath"
                :collapsed="collapsed"
                :badges="badges"
                @navigate="closeDrawer"
            />
        </div>

        <SidebarWater />

        <!-- A tinted panel keeps the account text readable over the water. -->
        <div
            :class="
                cn('aq-rail-panel mb-3 shrink-0 rounded-xl', collapsed ? 'mx-2 py-2' : 'mx-3 p-2')
            "
        >
            <SidebarAccountFooter :collapsed="collapsed" />
        </div>
    </aside>

    <Sheet v-model:open="open">
        <SheetContent
            :id="panelId"
            side="left"
            class="aq-rail dark bg-aq-base text-surface-0 w-80 max-w-[85vw] gap-0 p-0 data-[side=left]:border-r-0"
            :aria-describedby="undefined"
        >
            <SheetTitle class="sr-only">Navigation</SheetTitle>
            <div class="flex h-16 shrink-0 items-center px-4 pe-12">
                <BrandLockup @click="closeDrawer" />
            </div>
            <div class="aq-scroll-quiet min-h-0 flex-1 overflow-y-auto p-3">
                <SidebarNav
                    :groups="groups"
                    :current-path="currentPath"
                    :badges="badges"
                    @navigate="closeDrawer"
                />
            </div>
            <SidebarWater />

            <div class="aq-rail-panel mx-3 mb-3 shrink-0 rounded-xl p-2">
                <SidebarAccountFooter />
            </div>
        </SheetContent>
    </Sheet>

    <!-- `aria-controls` must never be a dangling IDREF. -->
    <div v-if="!open" :id="panelId" hidden />
</template>
