<script setup lang="ts">
/**
 * The solid icons of the claim screens. Lucide draws outlines, so each glyph
 * says how it fills: a detail inside the shape is cut out in the card colour.
 * Decorative: the text beside it names it.
 */
import type { Component, HTMLAttributes } from 'vue';
import { Camera, Droplet, FileText, House, ShieldCheck, UserRound, Users, Zap } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { ICON_INK, ICON_STROKE } from '../definitions';

const { icon, class: className = undefined } = defineProps<{
    icon: Component;
    class?: HTMLAttributes['class'];
}>();

/** The first path is the shape; the ones after it are drawn over the fill. */
const CUT_OUT = 'fill-current [&>path+path]:stroke-aq-card';

/* An icon with no entry stays an outline. */
const FILLS = new Map<Component, string>([
    [Camera, 'fill-current [&>circle]:fill-aq-card'],
    [Droplet, 'fill-current'],
    [FileText, CUT_OUT],
    [House, 'fill-current'],
    [ShieldCheck, CUT_OUT],
    [UserRound, 'fill-current'],
    [Users, 'fill-current'],
    [Zap, 'fill-current'],
]);
</script>

<template>
    <component
        :is="icon"
        :class="cn(ICON_INK, FILLS.get(icon), className)"
        :stroke-width="ICON_STROKE"
        aria-hidden="true"
    />
</template>
