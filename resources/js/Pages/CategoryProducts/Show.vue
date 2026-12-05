<script setup lang="ts">
import { computed } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { Package } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { Button } from '@/Components/ui/button';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, CATEGORY_PRODUCTS as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { categoryProduct, ...abilities } = defineProps<{
    categoryProduct: Modules.Products.Data.CategoryProductDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const page = usePage<{ authPermissions?: string[] }>();
const record = computed(() => categoryProduct.data);
const title = computed(() => catalogName(CATALOG, record.value));
/* A courtesy: the product list checks the same permission itself. */
const canSeeProducts = computed(
    () =>
        record.value.deleted_at === null &&
        (page.props.authPermissions ?? []).includes('VIEW_ANY_PRODUCT'),
);
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="record">
        <template v-if="canSeeProducts" #actions>
            <Button as-child variant="outline">
                <Link :href="`/products?filter%5Bcategory%5D=${record.uuid}`">
                    <Package class="size-4" aria-hidden="true" />
                    View products
                </Link>
            </Button>
        </template>
    </CatalogShow>
</template>
