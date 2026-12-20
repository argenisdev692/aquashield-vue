<script setup lang="ts">
/** The card beside the wizard: what the claim holds so far. */
import { computed } from 'vue';
import { Droplet, FileText, House, UserRound } from '@lucide/vue';
import { Card, CardContent } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import ClaimIcon from './ClaimIcon.vue';

const { number, status, damageType, customer, property } = defineProps<{
    number: string;
    status: string;
    damageType: string;
    customer: string;
    property: string;
}>();

const facts = computed(() => [
    { icon: Droplet, label: 'Damage type', value: damageType },
    { icon: UserRound, label: 'Customer', value: customer },
    { icon: House, label: 'Property', value: property },
]);
</script>

<template>
    <aside aria-label="Claim overview" class="lg:sticky lg:top-20">
        <!-- The image closes the card flush; without it the padding stays. -->
        <Card class="overflow-hidden lg:pb-0 lg:dark:pb-(--card-spacing)">
            <CardContent class="flex flex-col gap-4">
                <h2
                    class="text-surface-900 dark:text-surface-0 flex items-center gap-2 text-lg font-bold"
                >
                    <ClaimIcon :icon="FileText" class="size-6" />
                    Claim overview
                </h2>
                <div>
                    <p class="text-surface-600 dark:text-surface-300 text-xs">Claim number</p>
                    <p class="text-surface-900 dark:text-surface-0 text-xl font-bold wrap-anywhere">
                        {{ number === '' ? 'Assigned on submit' : number }}
                    </p>
                </div>
                <div>
                    <p class="text-surface-600 dark:text-surface-300 mb-1 text-xs">Status</p>
                    <Tag variant="warning" class="px-4 py-1 text-sm tracking-normal normal-case">
                        {{ status === '' ? 'Drafting' : status }}
                    </Tag>
                </div>
                <dl class="border-aq-content-line flex flex-col gap-3 border-t pt-4">
                    <div v-for="fact in facts" :key="fact.label" class="relative ps-8">
                        <dt class="text-surface-600 dark:text-surface-300 text-xs">
                            <ClaimIcon :icon="fact.icon" class="absolute start-0 top-0.5 size-5" />
                            {{ fact.label }}
                        </dt>
                        <dd
                            class="text-surface-900 dark:text-surface-0 text-sm font-semibold wrap-anywhere"
                        >
                            {{ fact.value === '' ? 'Not set yet' : fact.value }}
                        </dd>
                    </div>
                </dl>
            </CardContent>
            <img
                src="/img/house.webp"
                alt=""
                width="480"
                height="300"
                decoding="async"
                class="hidden w-full lg:block lg:dark:hidden"
            />
        </Card>
    </aside>
</template>
