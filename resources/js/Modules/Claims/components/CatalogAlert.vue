<script setup lang="ts">
/** Says that some of the form's lists did not load, and asks for them again. */
import { computed } from 'vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import { Button } from '@/Components/ui/button';

const { catalogs } = defineProps<{
    catalogs: ReadonlyArray<{ failed: boolean; retry: () => void }>;
}>();

const failed = computed(() => catalogs.filter((catalog) => catalog.failed));
const retry = (): void => failed.value.forEach((catalog) => catalog.retry());
</script>

<template>
    <template v-if="failed.length > 0">
        <FormAlert message="Some lists could not be loaded." />
        <div>
            <Button type="button" variant="outline" size="sm" @click="retry">Try again</Button>
        </div>
    </template>
</template>
