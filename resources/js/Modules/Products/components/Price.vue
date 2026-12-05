<script lang="ts">
/** One `Intl` instance for every cell. */
const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
</script>

<script setup lang="ts">
import NotSet from '@/Components/NotSet.vue';

/*
 * The wire value is a decimal string with two places. `decimal(10,2)` has ten
 * significant digits, which a double formats exactly; it is never sent back.
 */
const { value } = defineProps<{ value: string | null }>();
</script>

<template>
    <NotSet v-if="value === null || value === ''" />
    <template v-else>{{ USD.format(Number(value)) }}</template>
</template>
