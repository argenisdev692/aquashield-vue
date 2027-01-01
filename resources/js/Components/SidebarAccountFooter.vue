<script setup lang="ts">
/**
 * The account block at the foot of the rail and the drawer. The avatar and name
 * open settings; sign out is its own button, apart from them and always visible,
 * so it needs no menu and works on touch. It asks before ending the session.
 */
import { computed, ref, useTemplateRef } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import { LogOut } from '@lucide/vue';
import SignOutDialog from '@/Components/SignOutDialog.vue';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/Components/ui/tooltip';
import { isActivePath, SETTINGS_NAV } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const { collapsed = false } = defineProps<{ collapsed?: boolean }>();

const page = usePage();
const user = computed(() => page.props.user ?? null);

// The rail has no Settings row, so this block says when that page is open.
const onSettings = computed(() => isActivePath(page.url.split('?')[0] ?? '', SETTINGS_NAV.href));

const initials = computed(
    () =>
        (user.value?.name ?? '')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('') || 'AS',
);

const confirming = ref(false);
const signOutButton = useTemplateRef<HTMLButtonElement>('signOutButton');
</script>

<template>
    <div
        v-if="user"
        :class="collapsed ? 'flex flex-col items-center gap-2' : 'flex items-center gap-1'"
    >
        <Tooltip :disabled="!collapsed">
            <TooltipTrigger as-child>
                <Link
                    :href="SETTINGS_NAV.href"
                    :aria-label="collapsed ? `Account settings for ${user.name}` : undefined"
                    :aria-current="onSettings ? 'page' : undefined"
                    :data-active="onSettings || undefined"
                    :class="
                        cn(
                            'aq-rail-item focus-visible:outline-aq-focus rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                            collapsed
                                ? 'grid size-11 place-items-center'
                                : 'flex min-w-0 flex-1 items-center gap-2.5 p-1',
                        )
                    "
                >
                    <Avatar class="size-9 shrink-0">
                        <AvatarImage
                            v-if="user.profile_photo_url"
                            :src="user.profile_photo_url"
                            class="object-cover"
                        />
                        <AvatarFallback
                            class="bg-aq-accent/15 text-aq-action dark:text-surface-0 text-xs font-semibold"
                        >
                            {{ initials }}
                        </AvatarFallback>
                    </Avatar>
                    <span v-if="!collapsed" class="min-w-0 flex-1">
                        <span
                            class="text-surface-900 dark:text-surface-0 block truncate text-[13px] leading-tight font-medium"
                            :title="user.name"
                        >
                            {{ user.name }}
                        </span>
                        <span
                            class="text-surface-600 dark:text-surface-300 mt-0.5 block truncate text-xs leading-tight"
                            :title="user.email"
                        >
                            {{ user.email }}
                        </span>
                    </span>
                </Link>
            </TooltipTrigger>
            <TooltipContent v-if="collapsed" side="right">Account settings</TooltipContent>
        </Tooltip>

        <Tooltip>
            <TooltipTrigger as-child>
                <button
                    ref="signOutButton"
                    type="button"
                    aria-label="Sign out"
                    class="aq-rail-item text-surface-500 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:text-surface-0 grid size-9 shrink-0 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="confirming = true"
                >
                    <LogOut class="size-4" aria-hidden="true" />
                </button>
            </TooltipTrigger>
            <TooltipContent :side="collapsed ? 'right' : 'top'">Sign out</TooltipContent>
        </Tooltip>

        <SignOutDialog v-model:open="confirming" :final-focus="() => signOutButton" />
    </div>
</template>
