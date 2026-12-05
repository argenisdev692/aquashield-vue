<script setup lang="ts">
/** Create and edit share one form for every catalogue; the server stays authoritative. */
import { computed, defineAsyncComponent, h, shallowRef, useId, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import DateField from '@/Components/Forms/DateField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Skeleton } from '@/Components/ui/skeleton';
import { todayLocalIso } from '@/lib/date';
import { useFocusOnRejection, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { useCatalogAvailability } from '../composables/useCatalogAvailability';
import type { CatalogDefinition, CatalogRecord } from '../definitions';
import { catalogForm, catalogSchema, isEmailAddress } from '../schemas/catalog';
import AvailabilityMessage from './AvailabilityMessage.vue';
import ColorField from './ColorField.vue';

/* Only the catalogues with a phone download libphonenumber. */
const PhoneField = defineAsyncComponent({
    loader: () => import('@/Components/Forms/PhoneField.vue'),
    // Label plus control, so nothing below jumps when the chunk lands.
    loadingComponent: () => h(Skeleton, { class: 'h-[3.9rem] w-full' }),
    delay: 0,
});

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { catalog, record = undefined } = defineProps<{
    catalog: CatalogDefinition;
    record?: CatalogRecord;
}>();

/* One record per instance: the edit page keys this component by uuid. */
const initialRecord = record;
const editing = initialRecord !== undefined;
const base = `/${catalog.resource}`;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<
    Record<string, string>
>({
    initial: catalogForm(catalog, initialRecord),
    schema: catalogSchema(catalog),
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);

const name = computed(() => form[catalog.nameKey] ?? '');
const phone = computed(() => form.phone ?? '');
const nameHintId = useId();
const phoneHintId = useId();

/* An untouched value is the record's own: nothing to ask the server. */
const nameAvailability = useCatalogAvailability(
    catalog.resource,
    'name',
    name,
    initialRecord?.uuid ?? null,
    // Half an address would read as "available": ask once it is one.
    () =>
        name.value !== (initialRecord?.[catalog.nameKey] ?? '') &&
        (catalog.nameKind !== 'email' || isEmailAddress(name.value.trim())),
);
const phoneAvailability = useCatalogAvailability(
    catalog.resource,
    'phone',
    phone,
    initialRecord?.uuid ?? null,
    () => phone.value !== (initialRecord?.phone ?? ''),
);

const labels = Object.fromEntries(
    [{ key: catalog.nameKey, label: catalog.nameLabel }, ...catalog.fields].map((field) => [
        field.key,
        field.label,
    ]),
);

const today = todayLocalIso();

const cancel = (): void => {
    router.visit(initialRecord === undefined ? base : `${base}/${initialRecord.uuid}`);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        const options = {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        };

        if (initialRecord === undefined) {
            form.post(base, options);

            return;
        }

        form.put(`${base}/${initialRecord.uuid}`, options);
    });
};
</script>

<template>
    <form
        class="mx-auto mt-6 flex max-w-5xl flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
            <FormErrorSummary :errors="errors" :labels="labels" :submit-attempts="submitAttempts" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <div>
                    <!-- `off`: the browser would offer the user's own address. -->
                    <TextField
                        :label="catalog.nameLabel"
                        :name="catalog.nameKey"
                        :type="catalog.nameKind ?? 'text'"
                        autocomplete="off"
                        :autocapitalize="catalog.nameKind === 'email' ? 'none' : undefined"
                        :hint="catalog.nameHint"
                        :described-by="nameHintId"
                        required
                        maxlength="255"
                        :autofocus="!editing"
                        :disabled="form.processing"
                        :model-value="name"
                        :error="errors[catalog.nameKey]"
                        @update:model-value="setField(catalog.nameKey, $event)"
                        @blur="touch(catalog.nameKey)"
                    />
                    <AvailabilityMessage :id="nameHintId" :value="nameAvailability" />
                </div>

                <div
                    v-for="field in catalog.fields"
                    :key="field.key"
                    :class="field.kind === 'textarea' ? 'lg:col-span-2' : undefined"
                >
                    <SelectField
                        v-if="field.kind === 'select'"
                        :label="field.label"
                        :name="field.key"
                        :hint="field.hint"
                        required
                        :options="field.options ?? []"
                        :disabled="form.processing"
                        :model-value="form[field.key] ?? ''"
                        :error="errors[field.key]"
                        @update:model-value="setField(field.key, String($event ?? ''))"
                        @blur="touch(field.key)"
                    />
                    <DateField
                        v-else-if="field.kind === 'date'"
                        :label="field.label"
                        :name="field.key"
                        :hint="field.hint"
                        :max="today"
                        :disabled="form.processing"
                        :model-value="form[field.key] || null"
                        :error="errors[field.key]"
                        @update:model-value="setField(field.key, $event ?? '')"
                        @blur="touch(field.key)"
                    />
                    <template v-else-if="field.kind === 'phone'">
                        <PhoneField
                            :label="field.label"
                            :name="field.key"
                            :hint="field.hint"
                            :described-by="phoneHintId"
                            :disabled="form.processing"
                            :model-value="form[field.key] ?? ''"
                            :error="errors[field.key]"
                            @update:model-value="(value: string) => setField(field.key, value)"
                            @blur="touch(field.key)"
                        />
                        <AvailabilityMessage :id="phoneHintId" :value="phoneAvailability" />
                    </template>
                    <ColorField
                        v-else-if="field.kind === 'color'"
                        :label="field.label"
                        :name="field.key"
                        :hint="field.hint"
                        :presets="field.presets ?? []"
                        :preview="name.trim() || catalog.singular"
                        :disabled="form.processing"
                        :model-value="form[field.key] ?? ''"
                        :error="errors[field.key]"
                        @update:model-value="setField(field.key, $event)"
                        @blur="touch(field.key)"
                    />
                    <TextareaField
                        v-else-if="field.kind === 'textarea'"
                        :label="field.label"
                        :name="field.key"
                        :hint="field.hint"
                        :rows="4"
                        :maxlength="field.maxLength"
                        :disabled="form.processing"
                        :model-value="form[field.key] ?? ''"
                        :error="errors[field.key]"
                        @update:model-value="setField(field.key, $event)"
                        @blur="touch(field.key)"
                    />
                    <TextField
                        v-else
                        :label="field.label"
                        :name="field.key"
                        :type="field.kind"
                        :hint="field.hint"
                        :maxlength="field.maxLength"
                        :disabled="form.processing"
                        :model-value="form[field.key] ?? ''"
                        :error="errors[field.key]"
                        @update:model-value="setField(field.key, $event)"
                        @blur="touch(field.key)"
                    />
                </div>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="name || `New ${catalog.singular}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : `Create ${catalog.singular}`"
            cancel-label="Cancel"
            :idle-label="editing ? 'Record loaded' : 'New record'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
