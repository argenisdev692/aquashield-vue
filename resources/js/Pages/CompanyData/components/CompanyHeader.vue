<script setup lang="ts">
/** The identity block above the tabs: brand mark, status tags and contact. */
import { computed } from 'vue';
import { BadgeCheck, Building2, Globe, Mail, MapPin } from '@lucide/vue';
import { Tag } from '@/Components/ui/tag';

const { company, assets, canUpdate } = defineProps<{
    company: Modules.CompanyData.Data.CompanyDataDto;
    assets: Modules.CompanyData.Data.CompanyAssetsDto;
    canUpdate: boolean;
}>();

const location = computed(() =>
    [company.city, company.state, company.country]
        .filter((value) => value !== null && value.trim() !== '')
        .join(', '),
);
const verifiedAddress = computed(() => company.latitude !== null && company.longitude !== null);

/* Only an http(s) URL becomes a link; anything else is shown as text. */
const websiteHref = computed(() =>
    /^https?:\/\//i.test(company.website ?? '') ? company.website! : undefined,
);

const LINK_CLASS =
    'text-surface-700 hover:text-aq-accent-text focus-visible:outline-aq-accent dark:text-surface-200 underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
</script>

<template>
    <section
        class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 overflow-hidden rounded-2xl border shadow-sm"
    >
        <div class="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-6">
            <div
                class="border-aq-shell-line bg-surface-50 dark:bg-surface-950/60 grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border"
            >
                <img
                    v-if="assets.logo_url !== null"
                    :src="assets.logo_url"
                    :alt="`${company.company_name} logo`"
                    class="size-full object-contain p-2"
                />
                <Building2 v-else class="text-aq-accent size-7" aria-hidden="true" />
            </div>

            <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                    <h2
                        class="font-heading text-surface-900 dark:text-surface-0 min-w-0 truncate text-xl font-semibold tracking-tight"
                    >
                        {{ company.company_name }}
                    </h2>
                    <Tag :variant="canUpdate ? 'success' : 'outline'">
                        {{ canUpdate ? 'Can edit' : 'View only' }}
                    </Tag>
                    <Tag :variant="verifiedAddress ? 'success' : 'outline'">
                        {{ verifiedAddress ? 'Verified address' : 'Manual address' }}
                    </Tag>
                </div>

                <p v-if="company.name" class="text-surface-600 dark:text-surface-300 mt-1 text-sm">
                    {{ company.name }}
                </p>

                <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <div v-if="company.email" class="flex min-w-0 items-center gap-1.5">
                        <dt class="sr-only">Email</dt>
                        <Mail
                            class="text-surface-500 dark:text-surface-300 size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <dd class="min-w-0 truncate">
                            <a :href="`mailto:${company.email}`" :class="LINK_CLASS">
                                {{ company.email }}
                            </a>
                        </dd>
                    </div>
                    <div v-if="company.website" class="flex min-w-0 items-center gap-1.5">
                        <dt class="sr-only">Website</dt>
                        <Globe
                            class="text-surface-500 dark:text-surface-300 size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <dd class="min-w-0 truncate">
                            <a
                                :href="websiteHref"
                                target="_blank"
                                rel="noreferrer noopener"
                                :class="LINK_CLASS"
                            >
                                {{ company.website }}
                            </a>
                        </dd>
                    </div>
                    <div v-if="location" class="flex min-w-0 items-center gap-1.5">
                        <dt class="sr-only">Location</dt>
                        <MapPin
                            class="text-surface-500 dark:text-surface-300 size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <dd class="text-surface-600 dark:text-surface-300 min-w-0 truncate">
                            {{ location }}
                        </dd>
                    </div>
                </dl>

                <p
                    v-if="verifiedAddress"
                    class="text-aq-success mt-3 flex items-center gap-1.5 text-xs"
                >
                    <BadgeCheck class="size-3.5" aria-hidden="true" />
                    Address confirmed with Google Places.
                </p>
            </div>
        </div>
    </section>
</template>
