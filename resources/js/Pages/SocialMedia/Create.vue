<script setup lang="ts">
/** The content studio: generate ideas, pick one, generate its package. */
import { computed, nextTick, reactive, shallowRef, useTemplateRef, watch } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { useUnsavedChangesWarning } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { readSession, writeSession } from '@/Modules/SocialMedia/composables/session';
import {
    useSocialMediaStudio,
    type GenerateContentInput,
} from '@/Modules/SocialMedia/composables/useSocialMediaStudio';
import GeneratePanel from './components/GeneratePanel.vue';
import IdeaBank from './components/IdeaBank.vue';
import IdeaGenerator from './components/IdeaGenerator.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Idea = Modules.SocialMedia.Application.DTOs.SocialMediaIdeaData;

const { ideas, canCreateIdea, canUpdateIdea, canDeleteIdea } = defineProps<{
    ideas: Idea[];
    canCreateIdea: boolean;
    canUpdateIdea: boolean;
    canDeleteIdea: boolean;
}>();

const ACTIVE_KEY = 'social-media:generation-idea';

const readActive = (): { uuid: string; title: string } | null => {
    try {
        const parsed: unknown = JSON.parse(readSession(ACTIVE_KEY) ?? 'null');

        if (typeof parsed !== 'object' || parsed === null) {
            return null;
        }

        const { uuid, title } = parsed as Record<string, unknown>;

        return typeof uuid === 'string' && typeof title === 'string' ? { uuid, title } : null;
    } catch {
        return null;
    }
};

const studio = reactive(useSocialMediaStudio());
const active = shallowRef(readActive());

watch(active, (next) => writeSession(ACTIVE_KEY, next === null ? null : JSON.stringify(next)));

const selectedUuid = shallowRef(active.value?.uuid ?? ideas[0]?.uuid ?? null);
const selected = computed(
    () => ideas.find((idea) => idea.uuid === selectedUuid.value) ?? ideas[0] ?? null,
);
const isActiveSelected = computed(() => active.value?.uuid === selected.value?.uuid);
const activeIdea = computed(() => ideas.find((idea) => idea.uuid === active.value?.uuid) ?? null);

const dirty = shallowRef<Readonly<Record<string, boolean>>>({});
const isDirty = computed(() => Object.values(dirty.value).some(Boolean));
const markDirty = (source: string, value: boolean): void => {
    if ((dirty.value[source] ?? false) !== value) {
        dirty.value = { ...dirty.value, [source]: value };
    }
};
const guard = useNavigationGuard(isDirty);
useUnsavedChangesWarning(isDirty);

const generator = useTemplateRef<HTMLElement>('generator');
const brief = useTemplateRef<HTMLElement>('brief');
const pendingIdea = shallowRef<Idea | null>(null);

const scrollTo = (element: HTMLElement | null): void => {
    element?.scrollIntoView?.({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
    });
};

/* On a narrow screen the brief sits below the generator, so bring it into view. */
const select = async (idea: Idea): Promise<void> => {
    selectedUuid.value = idea.uuid;
    pendingIdea.value = null;
    studio.resetStart();
    await nextTick();
    scrollTo(brief.value);
};

const requestSelect = (idea: Idea): void => {
    if (idea.uuid === selected.value?.uuid) {
        return;
    }

    if (dirty.value.generate) {
        pendingIdea.value = idea;

        return;
    }

    void select(idea);
};

/* Bound to the idea the request was made for, not to the one on screen later. */
const startFor = async (input: GenerateContentInput, idea: Idea): Promise<void> => {
    await studio.start(input);
    active.value = { uuid: idea.uuid, title: idea.title };
};

const dismiss = (): void => {
    studio.reset();
    active.value = null;
};

const jumpToGenerator = (): void => {
    scrollTo(generator.value);
    generator.value
        ?.querySelector<HTMLInputElement>('input[name="niche"]')
        ?.focus({ preventScroll: true });
};

const tagVariant = computed(() => {
    if (studio.generation?.status === 'ready') {
        return 'success';
    }

    return studio.generation?.status === 'needs_review' ? 'warning' : 'default';
});
</script>

<template>
    <Head title="Content Studio" />
    <PageHeader
        title="Content Studio"
        subtitle="Generate ideas, organize content and create posts for your channels."
    >
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link href="/social-media">Back to list</Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-6">
        <Card v-if="studio.generation && !isActiveSelected">
            <CardContent class="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                    <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                        Generation {{ studio.generation.status.replaceAll('_', ' ') }}
                    </p>
                    <p class="text-surface-500 dark:text-surface-300 text-xs">
                        “{{ active?.title ?? studio.generation.topic }}”
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Tag :variant="tagVariant">
                        {{ studio.generation.status.replaceAll('_', ' ') }}
                    </Tag>
                    <Button
                        v-if="activeIdea"
                        size="sm"
                        variant="outline"
                        @click="requestSelect(activeIdea)"
                    >
                        View idea
                    </Button>
                    <template v-if="studio.generation.status !== 'generating'">
                        <Button as-child size="sm">
                            <Link :href="`/social-media/${studio.generation.uuid}/edit`">
                                Review package
                            </Link>
                        </Button>
                        <Button size="sm" variant="ghost" @click="dismiss">Dismiss</Button>
                    </template>
                </div>
            </CardContent>
        </Card>

        <div class="grid items-start gap-6 xl:grid-cols-12">
            <div class="flex min-w-0 flex-col gap-6 xl:col-span-8">
                <div v-if="canCreateIdea" ref="generator">
                    <IdeaGenerator
                        :suggest="studio.suggest"
                        :suggest-error="studio.suggestError"
                        :pending="studio.isSuggesting"
                        @dirty-change="markDirty('generator', $event)"
                    />
                </div>
                <div v-if="selected" ref="brief">
                    <GeneratePanel
                        :key="`${selected.uuid}-${selected.updated_at}`"
                        :idea="selected"
                        :start="startFor"
                        :start-error="
                            studio.startedTopic === selected.title ? studio.startError : null
                        "
                        :generation="studio.generation"
                        :generation-error="studio.generationError"
                        :is-generating="studio.isGenerating"
                        :is-this-idea="isActiveSelected"
                        @dismiss="dismiss"
                        @retry="studio.retryGeneration()"
                        @dirty-change="markDirty('generate', $event)"
                    />
                </div>
            </div>
            <div class="min-w-0 xl:sticky xl:top-24 xl:col-span-4">
                <IdeaBank
                    :ideas="ideas"
                    :can-create="canCreateIdea"
                    :can-update="canUpdateIdea"
                    :can-delete="canDeleteIdea"
                    :selected-uuid="selected?.uuid ?? null"
                    @select="requestSelect"
                    @jump-to-generator="jumpToGenerator"
                    @dirty-change="markDirty('manualIdea', $event)"
                />
            </div>
        </div>
    </div>

    <CrudDialog
        :open="pendingIdea !== null"
        :title="`Discard the brief for “${selected?.title ?? 'this idea'}”?`"
        description="Switching ideas replaces the generation form. Your current brief changes will be discarded."
        confirm-label="Switch idea"
        confirm-variant="destructive"
        @update:open="(next) => !next && (pendingIdea = null)"
        @confirm="pendingIdea && select(pendingIdea)"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The idea itself and any generated package are not changed.
        </p>
    </CrudDialog>

    <UnsavedChangesDialog :guard="guard" />
</template>
