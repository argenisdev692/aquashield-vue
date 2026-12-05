<script setup lang="ts">
/*
 * Its own chunk on purpose: the formatter carries libphonenumber metadata, which
 * catalogues without a phone column must not download. Load it with
 * `defineAsyncComponent`.
 */
import { formatPhoneDisplay } from '@/lib/phone';

const { value } = defineProps<{ value: string }>();
</script>

<template>{{ formatPhoneDisplay(value) }}</template>
