<script setup lang="ts">
/**
 * The account block at the foot of the rail. Identity opens settings; the
 * ellipsis (or the avatar when collapsed) opens a menu with sign out, so a
 * mis-aimed click cannot end the session.
 */
import { computed } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import { LogOut, MoreHorizontal } from '@lucide/vue';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { useLogout } from '@/lib/auth';
import { SETTINGS_NAV } from '@/lib/navigation';

const { collapsed = false } = defineProps<{ collapsed?: boolean }>();

const page = usePage<{ user?: App.Data.Auth.UserData | null }>();
const user = computed(() => page.props.user ?? null);
const logout = useLogout();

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
</script>

<template>
    <div v-if="user" :class="collapsed ? 'flex justify-center' : 'flex items-center gap-1'">
        <Link
            v-if="!collapsed"
            :href="SETTINGS_NAV.href"
            class="hover:bg-surface-0 focus-visible:outline-aq-focus dark:hover:bg-surface-800 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <Avatar class="size-9 shrink-0">
                <AvatarImage
                    v-if="user.profile_photo_url"
                    :src="user.profile_photo_url"
                    class="object-cover"
                />
                <AvatarFallback class="bg-aq-accent/15 text-aq-action text-xs font-semibold">
                    {{ initials }}
                </AvatarFallback>
            </Avatar>
            <span class="min-w-0 flex-1">
                <span
                    class="text-surface-900 dark:text-surface-0 block truncate text-[13px] leading-tight font-medium"
                    :title="user.name"
                >
                    {{ user.name }}
                </span>
                <span
                    class="text-surface-600 dark:text-surface-300 mt-0.5 block truncate text-[11px] leading-tight"
                    :title="user.email"
                >
                    {{ user.email }}
                </span>
            </span>
        </Link>

        <DropdownMenu>
            <DropdownMenuTrigger as-child>
                <button
                    v-if="collapsed"
                    type="button"
                    :aria-label="`Account menu for ${user.name}`"
                    class="hover:ring-aq-accent/50 focus-visible:outline-aq-focus rounded-full transition-shadow duration-150 hover:ring-2 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    <Avatar class="size-9 shrink-0">
                        <AvatarImage
                            v-if="user.profile_photo_url"
                            :src="user.profile_photo_url"
                            class="object-cover"
                        />
                        <AvatarFallback
                            class="bg-aq-accent/15 text-aq-action text-xs font-semibold"
                        >
                            {{ initials }}
                        </AvatarFallback>
                    </Avatar>
                </button>
                <button
                    v-else
                    type="button"
                    :aria-label="`Account actions for ${user.name}`"
                    class="text-surface-500 hover:bg-surface-0 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 grid size-8 shrink-0 place-items-center rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    <MoreHorizontal class="size-4" aria-hidden="true" />
                </button>
            </DropdownMenuTrigger>

            <!-- A panel beside a 72px rail opens right so it stays on screen. -->
            <DropdownMenuContent
                :side="collapsed ? 'right' : 'top'"
                align="end"
                :side-offset="8"
                class="w-60"
            >
                <DropdownMenuLabel class="flex flex-col gap-0.5 px-2 py-1.5">
                    <span class="text-surface-900 dark:text-surface-0 truncate text-sm font-medium">
                        {{ user.name }}
                    </span>
                    <span
                        class="text-surface-600 dark:text-surface-300 truncate text-xs font-normal"
                    >
                        {{ user.email }}
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child class="gap-2">
                    <Link :href="SETTINGS_NAV.href">
                        <component :is="SETTINGS_NAV.icon" class="size-4" aria-hidden="true" />
                        Account settings
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem class="gap-2" @select="logout()">
                    <LogOut class="size-4" aria-hidden="true" />
                    Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    </div>
</template>
