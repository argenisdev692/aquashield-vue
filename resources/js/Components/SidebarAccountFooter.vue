<script setup lang="ts">
/**
 * The account block at the foot of the rail and the drawer. The avatar and name
 * open settings; sign out is its own button, apart from them and always visible,
 * so it needs no menu and works on touch.
 */
import { computed } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import { LogOut } from '@lucide/vue';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/Components/ui/tooltip';
import { useLogout } from '@/lib/auth';
import { isActivePath, SETTINGS_NAV } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const { collapsed = false } = defineProps<{ collapsed?: boolean }>();

const page = usePage<{ user?: App.Data.Auth.UserData | null }>();
const user = computed(() => page.props.user ?? null);
const logout = useLogout();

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

// The second click of a double click would post a second sign out.
const signOut = (event: MouseEvent): void => {
    if (event.detail <= 1) {
        logout();
    }
};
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
                    :class="
                        cn(
                            'focus-visible:outline-aq-focus transition-[box-shadow,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                            collapsed
                                ? 'hover:ring-aq-accent/50 rounded-full hover:ring-2'
                                : 'hover:bg-surface-0 dark:hover:bg-surface-800 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1',
                            onSettings && 'ring-aq-accent ring-2',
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
                            class="bg-aq-accent/15 text-aq-action text-xs font-semibold"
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
                    type="button"
                    aria-label="Sign out"
                    class="text-surface-500 hover:bg-surface-0 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 grid size-9 shrink-0 place-items-center rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="signOut"
                >
                    <LogOut class="size-4" aria-hidden="true" />
                </button>
            </TooltipTrigger>
            <TooltipContent :side="collapsed ? 'right' : 'top'">Sign out</TooltipContent>
        </Tooltip>
    </div>
</template>
