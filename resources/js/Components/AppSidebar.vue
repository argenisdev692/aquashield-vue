<script setup lang="ts">
/** Primary navigation rail plus the mobile drawer. */
import { computed, useId, watch } from 'vue';
import { usePage } from '@inertiajs/vue3';
import BrandLockup from '@/Components/BrandLockup.vue';
import CollapseControl from '@/Components/CollapseControl.vue';
import SidebarAccountFooter from '@/Components/SidebarAccountFooter.vue';
import SidebarNav from '@/Components/SidebarNav.vue';
import { Sheet, SheetContent, SheetTitle } from '@/Components/ui/sheet';
import { CONTACT_INBOX_PATH, groupedPrimaryNav } from '@/lib/navigation';
import { useSidebar } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useUnreadContacts } from '@/Modules/ContactSupport/composables/useUnreadContacts';

const { currentPath, panelId } = defineProps<{
    currentPath: string;
    /** The id the header trigger points at with `aria-controls`. */
    panelId: string;
}>();

const open = defineModel<boolean>('open', { required: true });

const page = usePage<{ canManageStaff?: boolean; canManageAccess?: boolean }>();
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

// Crossing to desktop with the drawer open would leave a modal over the rail.
watch([() => currentPath, isDesktop], () => {
    open.value = false;
});
</script>

<template>
    <aside
        :id="railId"
        aria-label="Main navigation"
        :class="
            cn(
                'bg-aq-card border-aq-content-line/80 dark:from-aq-card dark:via-aq-card dark:to-surface-950 sticky top-0 hidden h-dvh shrink-0 flex-col border-e shadow-(--aq-shadow-rail) transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex dark:bg-linear-to-b',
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
            <CollapseControl :collapsed="collapsed" :controls="railId" @toggle="toggleCollapsed" />
        </div>

        <div class="aq-scroll-quiet min-h-0 flex-1 overflow-y-auto p-3">
            <SidebarNav
                :groups="groups"
                :current-path="currentPath"
                :collapsed="collapsed"
                :badges="badges"
                @navigate="closeDrawer"
            />
        </div>

        <div
            :class="
                cn('shrink-0', collapsed ? 'p-2' : 'border-aq-content-line mx-3 mb-3 border-t p-2')
            "
        >
            <SidebarAccountFooter :collapsed="collapsed" />
        </div>
    </aside>

    <Sheet v-model:open="open">
        <SheetContent
            :id="panelId"
            side="left"
            class="w-80 max-w-[85vw] gap-0 p-0"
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
            <div class="border-aq-content-line mx-3 mb-3 shrink-0 border-t p-2">
                <SidebarAccountFooter />
            </div>
        </SheetContent>
    </Sheet>

    <!-- `aria-controls` must never be a dangling IDREF. -->
    <div v-if="!open" :id="panelId" hidden />
</template>
