<script setup lang="ts">
/** One stored value, shown the same way in the list and on the detail screen. */
import { computed, defineAsyncComponent } from 'vue';
import NotSet from '@/Components/NotSet.vue';
import { formatIsoDate } from '@/lib/date';
import { optionLabel, type CatalogField } from '../definitions';
import ColorBadge from './ColorBadge.vue';

const PhoneText = defineAsyncComponent(() => import('./PhoneText.vue'));

const {
    field,
    value,
    linked = false,
} = defineProps<{
    field: CatalogField;
    value: string | null | undefined;
    /** The detail screen links phones, addresses and websites; a list cell does not. */
    linked?: boolean;
}>();

const text = computed(() => value ?? '');
const date = computed(() => (field.kind === 'date' ? formatIsoDate(text.value) : ''));

/* Only `http(s)` becomes a link: the server allowlists it, this re-checks. */
const webAddress = computed(() => field.kind === 'url' && /^https?:\/\//i.test(text.value));

const LINK =
    'text-aq-accent-text break-all underline underline-offset-2 transition-opacity duration-150 hover:opacity-80 motion-reduce:transition-none';
</script>

<template>
    <NotSet v-if="text === '' || (field.kind === 'date' && date === '')" />
    <a v-else-if="linked && field.kind === 'phone'" :href="`tel:${text}`" :class="LINK">
        <PhoneText :value="text" />
    </a>
    <PhoneText v-else-if="field.kind === 'phone'" :value="text" />
    <a v-else-if="linked && field.kind === 'email'" :href="`mailto:${text}`" :class="LINK">
        {{ text }}
    </a>
    <a
        v-else-if="linked && webAddress"
        :href="text"
        target="_blank"
        rel="noopener noreferrer"
        :class="LINK"
    >
        {{ text }}
        <span class="sr-only">(opens in a new tab)</span>
    </a>
    <ColorBadge v-else-if="field.kind === 'color'" :color="text" :label="text" />
    <template v-else-if="field.kind === 'select'">{{ optionLabel(field, text) }}</template>
    <template v-else-if="field.kind === 'date'">{{ date }}</template>
    <template v-else>{{ text }}</template>
</template>
