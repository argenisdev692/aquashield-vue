<script setup lang="ts">
/** One network's adapted copy, hashtags, thread and artwork. */
import { computed } from 'vue';
import { RefreshCw } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import TagsField from '@/Components/Forms/TagsField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import {
    platformCharacterLimits,
    type EditContentForm,
} from '@/Modules/SocialMedia/schemas/socialMedia';

type Platform = EditContentForm['platforms'][number];

const { platform, index, imageUrl, canUpdate, rendering, busy, fieldError } = defineProps<{
    platform: Platform;
    index: number;
    imageUrl: string | null;
    canUpdate: boolean;
    rendering: boolean;
    /** Another render is running. */
    busy: boolean;
    fieldError: (field: string) => string | undefined;
}>();

const emit = defineEmits<{ change: [patch: Partial<Platform>]; regenerate: [] }>();

const limit = computed(() => platformCharacterLimits[platform.platform]);
const overLimit = computed(
    () => limit.value !== undefined && platform.adapted_content.length > limit.value,
);

const name = (field: string): string => `platforms.${index}.${field}`;

const setThread = (value: string): void => {
    emit('change', {
        thread_tweets: value
            .split('\n')
            .map((tweet) => tweet.trim())
            .filter((tweet) => tweet !== ''),
    });
};
</script>

<template>
    <div
        class="border-aq-content-line bg-surface-50 dark:bg-surface-900 flex flex-col gap-3 rounded-lg border p-3"
    >
        <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm">
                <Tag variant="outline">{{ platform.platform }}</Tag>
            </h3>
            <span
                class="text-xs tabular-nums"
                :class="
                    overLimit
                        ? 'text-aq-danger-strong font-medium'
                        : 'text-surface-500 dark:text-surface-400'
                "
                title="Network character guidance; limits can change."
            >
                {{ platform.adapted_content.length
                }}{{ limit === undefined ? '' : ` / ${limit}` }} characters
            </span>
        </div>

        <img
            v-if="imageUrl !== null"
            :src="imageUrl"
            alt=""
            loading="lazy"
            decoding="async"
            class="h-32 w-full rounded-md object-cover"
        />

        <div v-if="canUpdate">
            <Button
                size="sm"
                variant="outline"
                :disabled="busy"
                :aria-label="`Regenerate ${platform.platform} image`"
                @click="emit('regenerate')"
            >
                <RefreshCw class="size-3.5" aria-hidden="true" />
                {{ rendering ? 'Rendering…' : 'Regenerate image' }}
            </Button>
        </div>

        <TextareaField
            :label="`${platform.platform} copy`"
            :name="name('adapted_content')"
            :rows="4"
            maxlength="5000"
            required
            :disabled="!canUpdate"
            :model-value="platform.adapted_content"
            :error="fieldError(name('adapted_content'))"
            @update:model-value="emit('change', { adapted_content: $event })"
        />
        <TagsField
            label="Platform hashtags"
            :name="name('hashtags')"
            :max-tags="30"
            :disabled="!canUpdate"
            :model-value="platform.hashtags"
            :error="fieldError(name('hashtags'))"
            @update:model-value="emit('change', { hashtags: $event })"
        />
        <template v-if="platform.platform === 'twitter'">
            <CheckboxField
                label="Publish as a thread"
                :name="name('is_thread')"
                hint="Each tweet is capped at 280 characters."
                :disabled="!canUpdate"
                :model-value="platform.is_thread"
                @update:model-value="emit('change', { is_thread: $event })"
            />
            <TextareaField
                v-if="platform.is_thread"
                label="Thread tweets (one per line)"
                :name="name('thread_tweets')"
                :rows="4"
                maxlength="7000"
                :disabled="!canUpdate"
                :model-value="platform.thread_tweets.join('\n')"
                :error="fieldError(name('thread_tweets'))"
                @update:model-value="setThread"
            />
        </template>
    </div>
</template>
