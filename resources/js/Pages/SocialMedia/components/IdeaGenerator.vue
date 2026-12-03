<script setup lang="ts">
/**
 * The studio's first step: one grounded batch of ideas. The batch is persisted
 * server-side, so the page re-reads the `ideas` prop.
 */
import { computed } from 'vue';
import { router } from '@inertiajs/vue3';
import { Sparkles, WandSparkles } from '@lucide/vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useDirtyReport } from '@/lib/dirty-report';
import { useZodForm } from '@/lib/forms';
import { HttpRequestError } from '@/lib/http';
import type { SuggestTopicsInput } from '@/Modules/SocialMedia/composables/useSocialMediaStudio';
import {
    aiTopicsInitial,
    aiTopicsSchema,
    businessGoalOptions,
    languageOptions,
    providerOptions,
} from '@/Modules/SocialMedia/schemas/socialMedia';

const { suggest, suggestError, pending } = defineProps<{
    suggest: (input: SuggestTopicsInput) => Promise<unknown>;
    suggestError: Error | null;
    pending: boolean;
}>();
const emit = defineEmits<{ dirtyChange: [dirty: boolean] }>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { ...aiTopicsInitial },
    schema: aiTopicsSchema,
});
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

/* A 422 lands on the fields; anything else is one message above them. */
const message = computed(() =>
    suggestError instanceof HttpRequestError && Object.keys(suggestError.fieldErrors).length > 0
        ? null
        : (suggestError?.message ?? null),
);

const run = async (): Promise<void> => {
    try {
        await suggest(form.data());
    } catch (cause) {
        if (cause instanceof HttpRequestError) {
            for (const [field, text] of Object.entries(cause.fieldErrors)) {
                if (Object.hasOwn(form.data(), field)) {
                    form.setError(field as keyof typeof aiTopicsInitial, text);
                }
            }
        }

        return;
    }

    router.reload({ only: ['ideas'] });
};

const SELECTS = [
    { name: 'provider', label: 'Provider', options: providerOptions },
    { name: 'language', label: 'Language', options: languageOptions },
] as const;
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle class="flex items-center gap-2">
                <Sparkles class="text-aq-accent size-4" aria-hidden="true" />
                AI Idea Generator
            </CardTitle>
            <CardDescription>
                Grounded in your company profile and current research. Each batch lands in your idea
                bank.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form class="flex flex-col gap-4" novalidate @submit.prevent="submit(() => void run())">
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <p
                    v-if="message"
                    role="alert"
                    class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
                >
                    {{ message }}
                </p>
                <div class="grid gap-4 sm:grid-cols-2">
                    <SelectField
                        v-for="select in SELECTS"
                        :key="select.name"
                        :label="select.label"
                        :name="select.name"
                        :options="select.options"
                        required
                        :model-value="form[select.name]"
                        :error="errors[select.name]"
                        @update:model-value="setField(select.name, String($event ?? ''))"
                    />
                </div>
                <TextField
                    label="Niche (optional)"
                    name="niche"
                    placeholder="Roofing, water mitigation, mold remediation…"
                    maxlength="255"
                    :model-value="form.niche"
                    :error="errors.niche"
                    @update:model-value="setField('niche', $event)"
                    @blur="touch('niche')"
                />
                <TextField
                    label="Audience (optional)"
                    name="audience"
                    placeholder="Homeowners in Houston"
                    maxlength="255"
                    :model-value="form.audience"
                    :error="errors.audience"
                    @update:model-value="setField('audience', $event)"
                    @blur="touch('audience')"
                />
                <SelectField
                    label="Business goal"
                    name="business_goal"
                    hint="Sets the angle every idea in the batch optimises for."
                    required
                    :options="businessGoalOptions"
                    :model-value="form.business_goal"
                    :error="errors.business_goal"
                    @update:model-value="setField('business_goal', String($event ?? ''))"
                />
                <Button type="submit" class="w-full" :disabled="pending">
                    <WandSparkles class="size-4" aria-hidden="true" />
                    {{ pending ? 'Researching…' : 'Generate 10 ideas' }}
                </Button>
            </form>
        </CardContent>
    </Card>
</template>
