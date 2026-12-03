<script lang="ts">
import { getCountries, getCountryCallingCode, type CountryCode } from 'libphonenumber-js';
import { countryName } from '@/lib/phone';

export interface CountryOption {
    code: CountryCode;
    name: string;
    callingCode: string;
    flag: string;
}

/** Regional-indicator pair; Windows draws the two letters instead. */
const flagEmoji = (code: string): string =>
    String.fromCodePoint(
        ...code
            .toUpperCase()
            .split('')
            .map((character) => 0x1f1e6 + character.charCodeAt(0) - 65),
    );

// Built once per app, not once per picker instance.
export const COUNTRY_OPTIONS: readonly CountryOption[] = getCountries()
    .map((code) => ({
        code,
        name: countryName(code),
        callingCode: getCountryCallingCode(code),
        flag: flagEmoji(code),
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
</script>

<script setup lang="ts">
/** Searchable country list: by name, ISO code or calling code. */
import { computed, shallowRef, watch, type HTMLAttributes } from 'vue';
import { ChevronsUpDown } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import { Command, CommandInput, CommandItem, CommandList } from '@/Components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';

const { disabled = false, class: className = undefined } = defineProps<{
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}>();

const model = defineModel<CountryCode>({ required: true });
const open = shallowRef(false);
const search = shallowRef('');

// A fresh open starts from the full list.
watch(open, (isOpen) => {
    if (isOpen) {
        search.value = '';
    }
});

const selected = computed(() => COUNTRY_OPTIONS.find((option) => option.code === model.value));

const matches = computed(() => {
    const query = search.value.trim().toLowerCase();

    if (query === '') {
        return COUNTRY_OPTIONS;
    }

    return COUNTRY_OPTIONS.filter((option) =>
        [option.name, option.code, `+${option.callingCode}`].some((text) =>
            text.toLowerCase().includes(query),
        ),
    );
});

const choose = (code: CountryCode): void => {
    model.value = code;
    open.value = false;
};
</script>

<template>
    <Popover v-model:open="open">
        <PopoverTrigger as-child>
            <Button
                variant="ghost"
                size="sm"
                :disabled="disabled"
                :aria-label="`Country calling code${
                    selected ? `: ${selected.name} +${selected.callingCode}` : ''
                }. Open the country search.`"
                :class="
                    cn(
                        'text-surface-700 hover:bg-surface-100 focus-visible:border-aq-accent dark:text-surface-100 dark:hover:bg-surface-800 h-7 shrink-0 gap-1.5 rounded-md px-1.5 text-xs transition-colors duration-150 motion-reduce:transition-none',
                        className,
                    )
                "
            >
                <span aria-hidden="true" class="text-base leading-none">{{
                    selected?.flag ?? '🌐'
                }}</span>
                <span class="font-medium tabular-nums">+{{ selected?.callingCode ?? '' }}</span>
                <ChevronsUpDown class="size-3 opacity-50" aria-hidden="true" />
            </Button>
        </PopoverTrigger>

        <PopoverContent
            align="start"
            :side-offset="6"
            class="w-[min(22rem,calc(100vw-2rem))] p-0"
            aria-label="Choose a country calling code"
        >
            <Command v-model:search="search">
                <CommandInput
                    label="Search country by name, ISO code or calling code"
                    placeholder="Search country, ISO or +351"
                />
                <CommandList class="max-h-72">
                    <p v-if="matches.length === 0" role="status" class="py-6 text-center text-sm">
                        No country matches “{{ search.trim() }}”.
                        <span class="text-surface-500 dark:text-surface-300 mt-1 block text-xs">
                            Try a name, an ISO code or a calling code.
                        </span>
                    </p>
                    <CommandItem
                        v-for="option in matches"
                        :key="option.code"
                        :value="option.code"
                        :checked="option.code === model"
                        class="gap-2.5 px-2 py-1.5"
                        @select="choose(option.code)"
                    >
                        <span
                            aria-hidden="true"
                            class="bg-surface-100 dark:bg-surface-800 grid size-6 shrink-0 place-items-center rounded-md text-base leading-none"
                        >
                            {{ option.flag }}
                        </span>
                        <span class="min-w-0 flex-1 truncate">{{ option.name }}</span>
                        <span
                            class="text-surface-500 dark:text-surface-300 shrink-0 font-mono text-[11px] tracking-wide uppercase"
                        >
                            {{ option.code }}
                        </span>
                        <span
                            class="text-surface-500 dark:text-surface-300 w-11 shrink-0 text-right tabular-nums"
                        >
                            +{{ option.callingCode }}
                        </span>
                    </CommandItem>
                </CommandList>
                <div
                    class="border-surface-200/80 text-surface-500 dark:border-surface-700 dark:text-surface-300 -mx-1 -mb-1 flex items-center justify-between rounded-b-xl border-t px-3 py-2 text-[11px]"
                >
                    <span>{{ COUNTRY_OPTIONS.length }} countries</span>
                    <span aria-hidden="true">↑↓ move · ↵ select · esc close</span>
                </div>
            </Command>
        </PopoverContent>
    </Popover>
</template>
