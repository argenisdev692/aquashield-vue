<script setup lang="ts">
/** Create and edit share one form; the server stays authoritative. */
import { shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { useFocusOnRejection, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { productForm, productSchema, type ProductForm } from '../schemas/product';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { categories, product = undefined } = defineProps<{
    categories: Shared.Application.DTOs.SelectOptionData[];
    product?: Modules.Products.Data.ProductData;
}>();

/* One product per instance: the edit page keys this component by uuid. */
const initialProduct = product;
const editing = initialProduct !== undefined;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<ProductForm>({
    initial: productForm(categories, initialProduct),
    schema: productSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);

const labels = {
    category_uuid: 'Category',
    product_name: 'Product name',
    price: 'Price',
    unit: 'Unit',
    order_position: 'Order position',
    product_description: 'Description',
};

const cancel = (): void => {
    router.visit(initialProduct === undefined ? '/products' : `/products/${initialProduct.uuid}`);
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

        if (initialProduct === undefined) {
            form.post('/products', options);

            return;
        }

        form.put(`/products/${initialProduct.uuid}`, options);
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
                <TextField
                    :label="labels.product_name"
                    name="product_name"
                    required
                    maxlength="255"
                    :autofocus="!editing"
                    :disabled="form.processing"
                    :model-value="form.product_name"
                    :error="errors.product_name"
                    @update:model-value="setField('product_name', $event)"
                    @blur="touch('product_name')"
                />
                <SelectField
                    :label="labels.category_uuid"
                    name="category_uuid"
                    placeholder="Choose a category"
                    required
                    :options="categories"
                    :disabled="form.processing"
                    :model-value="form.category_uuid || null"
                    :error="errors.category_uuid"
                    @update:model-value="setField('category_uuid', String($event ?? ''))"
                    @blur="touch('category_uuid')"
                />
                <TextField
                    :label="labels.price"
                    name="price"
                    inputmode="decimal"
                    hint="US dollars, for example 190.00."
                    :disabled="form.processing"
                    :model-value="form.price"
                    :error="errors.price"
                    @update:model-value="setField('price', $event)"
                    @blur="touch('price')"
                />
                <TextField
                    :label="labels.unit"
                    name="unit"
                    maxlength="50"
                    hint="For example EA, SF or HR."
                    :disabled="form.processing"
                    :model-value="form.unit"
                    :error="errors.unit"
                    @update:model-value="setField('unit', $event)"
                    @blur="touch('unit')"
                />
                <TextField
                    :label="labels.order_position"
                    name="order_position"
                    maxlength="255"
                    :disabled="form.processing"
                    :model-value="form.order_position"
                    :error="errors.order_position"
                    @update:model-value="setField('order_position', $event)"
                    @blur="touch('order_position')"
                />
                <div class="lg:col-span-2">
                    <TextareaField
                        :label="labels.product_description"
                        name="product_description"
                        :rows="4"
                        maxlength="5000"
                        :disabled="form.processing"
                        :model-value="form.product_description"
                        :error="errors.product_description"
                        @update:model-value="setField('product_description', $event)"
                        @blur="touch('product_description')"
                    />
                </div>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="form.product_name || 'New product'"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Create product'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Product loaded' : 'New product'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
