<script setup lang="ts">
/**
 * The generic home: what `/dashboard` renders for an account that may list
 * neither leads nor appointments.
 *
 * It has no server data of its own. The shortcuts come from the same navigation
 * model and shared permissions as the rail, so the two cannot disagree. A missing
 * tile is a courtesy, never a control: every route re-checks its permission.
 */
import { computed } from 'vue';
import { Head, usePage } from '@inertiajs/vue3';
import { LayoutGrid } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { DASHBOARD_PATH, SETTINGS_NAV, groupedPrimaryNav } from '@/lib/navigation';
import PasskeyPrompt from './components/PasskeyPrompt.vue';
import ShortcutSection from './components/ShortcutSection.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const page = usePage();

const subtitle = computed(() =>
    page.props.user ? `Welcome, ${page.props.user.first_name}.` : undefined,
);

const groups = computed(() =>
    groupedPrimaryNav(page.props.authPermissions ?? [], {
        manageStaff: page.props.canManageStaff === true,
        manageAccess: page.props.canManageAccess === true,
    })
        .map((group) => ({
            title: group.label ?? 'General',
            // The dashboard row would link to this very page.
            items: group.items.filter((item) => item.href !== DASHBOARD_PATH),
        }))
        .filter((group) => group.items.length > 0),
);
</script>

<template>
    <Head title="Dashboard" />
    <div class="relative isolate">
        <PageHeader title="Dashboard" :subtitle="subtitle" />

        <div class="mt-6 flex flex-col gap-6">
            <PasskeyPrompt v-if="page.props.passkeyPrompt === true" />

            <div
                v-if="groups.length === 0"
                class="border-aq-content-line flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center"
            >
                <span
                    class="bg-surface-100 text-surface-500 dark:bg-surface-800 dark:text-surface-300 grid size-11 place-items-center rounded-xl"
                >
                    <LayoutGrid class="size-5" aria-hidden="true" />
                </span>
                <h2 class="text-surface-900 dark:text-surface-0 mt-3 text-sm font-semibold">
                    No modules yet
                </h2>
                <p class="text-surface-600 dark:text-surface-300 mt-1 max-w-sm text-sm">
                    Your account does not have access to any module. Ask an administrator to grant
                    it.
                </p>
            </div>

            <ShortcutSection
                v-for="group in groups"
                :key="group.title"
                :title="group.title"
                :items="group.items"
            />

            <ShortcutSection title="Your account" :items="[SETTINGS_NAV]" />
        </div>
    </div>
</template>
