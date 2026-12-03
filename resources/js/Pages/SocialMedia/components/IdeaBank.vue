<script setup lang="ts">
/** The saved-ideas library: pick, edit, delete or add one by hand. */
import { shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { Lightbulb, Pencil, Plus, Trash2, WandSparkles } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import { Button } from '@/Components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { cn } from '@/lib/utils';
import { platformOptions } from '@/Modules/SocialMedia/schemas/socialMedia';
import IdeaEditDialog from './IdeaEditDialog.vue';
import ManualIdeaSheet from './ManualIdeaSheet.vue';

type Idea = Modules.SocialMedia.Application.DTOs.SocialMediaIdeaData;

const { ideas, canCreate, canUpdate, canDelete, selectedUuid } = defineProps<{
    ideas: Idea[];
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    selectedUuid: string | null;
}>();

const emit = defineEmits<{
    select: [idea: Idea];
    /** Empty bank: send focus back to the generator it points at. */
    jumpToGenerator: [];
    dirtyChange: [dirty: boolean];
}>();

const manualOpen = shallowRef(false);
const editing = shallowRef<Idea | null>(null);
const pendingDelete = shallowRef<Idea | null>(null);
const deleting = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const platformLabel = (platform: string): string =>
    platformOptions.find((option) => option.value === platform)?.label ?? platform;

const askDelete = (idea: Idea): void => {
    deleteError.value = null;
    pendingDelete.value = idea;
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    if (target === null || deleting.value) {
        return;
    }

    deleting.value = true;
    deleteError.value = null;
    router.delete(`/social-media/ideas/${target.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The idea could not be deleted.'),
        onSuccess: () => {
            pendingDelete.value = null;
            router.reload({ only: ['ideas'] });
        },
        onFinish: () => {
            deleting.value = false;
        },
    });
};

const SMALL = 'text-surface-500 dark:text-surface-400 text-xs';
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle class="flex items-center gap-2">
                <Lightbulb class="text-aq-accent size-4" aria-hidden="true" />
                Idea Bank
                <span class="text-surface-500 dark:text-surface-400 text-sm font-normal">
                    {{ ideas.length }}
                </span>
            </CardTitle>
            <CardDescription>
                Saved ideas &amp; selections. Pick one to preview, edit or generate its package.
            </CardDescription>
            <CardAction v-if="canCreate">
                <Button size="sm" variant="outline" @click="manualOpen = true">
                    <Plus class="size-3.5" aria-hidden="true" />
                    Add manually
                </Button>
            </CardAction>
        </CardHeader>

        <CardContent>
            <div
                v-if="ideas.length === 0"
                class="border-aq-content-line flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center"
            >
                <span class="bg-aq-accent/10 grid size-12 place-items-center rounded-full">
                    <Lightbulb class="text-aq-accent size-6" aria-hidden="true" />
                </span>
                <p class="text-surface-900 dark:text-surface-0 font-medium">
                    Your idea bank is empty
                </p>
                <p class="text-surface-600 dark:text-surface-300 max-w-xs text-sm">
                    Generate a batch with the AI Idea Generator, or add your own angle manually.
                </p>
                <Button v-if="canCreate" size="sm" @click="emit('jumpToGenerator')">
                    <WandSparkles class="size-3.5" aria-hidden="true" />
                    Generate ideas to get started
                </Button>
            </div>

            <ul
                v-else
                class="aq-scroll-quiet flex max-h-[32rem] flex-col gap-2 overflow-y-auto pe-1"
            >
                <li
                    v-for="idea in ideas"
                    :key="idea.uuid"
                    :class="
                        cn(
                            'bg-surface-50 dark:bg-surface-900 rounded-lg border p-3 transition-colors',
                            selectedUuid === idea.uuid
                                ? 'border-aq-accent/60 ring-aq-accent/30 ring-1'
                                : 'border-aq-content-line hover:border-aq-accent/40',
                        )
                    "
                >
                    <div class="flex items-start justify-between gap-2">
                        <button
                            type="button"
                            class="focus-visible:outline-aq-focus flex min-w-0 flex-1 flex-col gap-1 rounded-md text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                            @click="emit('select', idea)"
                        >
                            <span class="flex flex-wrap items-center gap-2">
                                <Tag :variant="idea.source === 'ai' ? 'default' : 'outline'">
                                    {{ idea.source === 'ai' ? 'AI' : 'Manual' }}
                                </Tag>
                                <Tag v-if="selectedUuid === idea.uuid" variant="success">
                                    Selected
                                </Tag>
                                <span v-if="idea.platform" :class="SMALL">
                                    {{ platformLabel(idea.platform) }}
                                </span>
                                <span v-if="idea.funnel_stage" :class="SMALL">
                                    {{ idea.funnel_stage.toUpperCase() }}
                                </span>
                            </span>
                            <span
                                class="text-surface-900 dark:text-surface-0 line-clamp-2 font-medium"
                            >
                                {{ idea.title }}
                            </span>
                            <span
                                v-if="idea.angle"
                                class="text-surface-600 dark:text-surface-300 line-clamp-2 text-xs"
                            >
                                {{ idea.angle }}
                            </span>
                        </button>

                        <div class="flex shrink-0 items-center gap-1">
                            <Button
                                size="sm"
                                :variant="selectedUuid === idea.uuid ? 'default' : 'outline'"
                                :aria-pressed="selectedUuid === idea.uuid"
                                :aria-label="
                                    selectedUuid === idea.uuid
                                        ? `${idea.title} is selected`
                                        : `Use ${idea.title}`
                                "
                                @click="emit('select', idea)"
                            >
                                {{ selectedUuid === idea.uuid ? 'Selected' : 'Use' }}
                            </Button>
                            <Button
                                v-if="canUpdate"
                                size="icon-sm"
                                variant="ghost"
                                :aria-label="`Edit ${idea.title}`"
                                @click="editing = idea"
                            >
                                <Pencil class="size-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                                v-if="canDelete"
                                size="icon-sm"
                                variant="ghost"
                                :aria-label="`Delete ${idea.title}`"
                                @click="askDelete(idea)"
                            >
                                <Trash2 class="size-3.5" aria-hidden="true" />
                            </Button>
                        </div>
                    </div>
                </li>
            </ul>
        </CardContent>

        <ManualIdeaSheet
            v-if="canCreate && manualOpen"
            @close="manualOpen = false"
            @dirty-change="emit('dirtyChange', $event)"
        />
        <IdeaEditDialog
            v-if="editing"
            :key="editing.uuid"
            :idea="editing"
            @close="editing = null"
        />
        <CrudDialog
            :open="pendingDelete !== null"
            :title="`Delete “${pendingDelete?.title ?? 'this idea'}”?`"
            description="The idea leaves your bank. Generated content is not affected."
            confirm-label="Delete"
            confirm-variant="destructive"
            :loading="deleting"
            :error="deleteError"
            @update:open="(next) => !next && (pendingDelete = null)"
            @confirm="confirmDelete"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                This action cannot be undone.
            </p>
        </CrudDialog>
    </Card>
</template>
