<script setup lang="ts">
/**
 * Entry screen of the internal workspace. It draws its own full-bleed chrome, so
 * it takes no layout. The 3D scene is the only part loaded on demand.
 */
import { Head } from '@inertiajs/vue3';
import CookieConsentBanner from '@/Components/CookieConsentBanner.vue';
import CursorOrb from '@/Components/CursorOrb.vue';
import WelcomeBrandMoment from '@/Components/WelcomeBrandMoment.vue';
import WelcomeFooter from '@/Components/WelcomeFooter.vue';
import WelcomeHeader from '@/Components/WelcomeHeader.vue';
import WelcomeHero from '@/Components/WelcomeHero.vue';
import WelcomePaths from '@/Components/WelcomePaths.vue';
import WelcomeWhy from '@/Components/WelcomeWhy.vue';

defineOptions({ inheritAttrs: false });

const { company } = defineProps<{ company: Modules.CompanyData.Data.CompanyBrandingDto }>();
</script>

<template>
    <Head :title="`${company.name} Operations`" />

    <div data-consent-clearance class="bg-aq-void min-h-screen">
        <WelcomeHeader :company="company" />

        <main id="main">
            <WelcomeHero />
            <WelcomeWhy />
            <!-- `WelcomeMockup` stays out until it has a current screenshot. -->
            <WelcomeBrandMoment />
            <WelcomePaths />
        </main>

        <WelcomeFooter :company="company" />
        <CookieConsentBanner />
        <CursorOrb />
    </div>
</template>
