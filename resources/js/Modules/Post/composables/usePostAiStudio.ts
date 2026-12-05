/**
 * The network boundary for `/posts/ai/*`. Topic research is a synchronous billed
 * call; generation is queued, and its owner-scoped status is polled until it is
 * terminal.
 */
import { computed, shallowRef } from 'vue';
import { useMutation, useQuery } from '@pinia/colada';
import { useDocumentVisibility } from '@vueuse/core';
import { requestJson } from '@/lib/http';
import { shouldStopPolling } from '@/lib/query-retry';

export type PostAiTopicIdea = Modules.Post.Application.DTOs.PostTopicIdeaData;
export type PostAiGeneration = Modules.Post.Application.DTOs.PostAiGenerationData;
export type PostAiDraft = Modules.Post.Application.DTOs.GeneratedPostContentData;
export type PostImageMode = Modules.Post.Domain.Enums.PostImageMode;

export interface SuggestTopicsInput {
    category_uuid: string;
    topic: string | null;
    provider: string | null;
}

export interface StartGenerationInput {
    topic: string;
    angle: string | null;
    key_trend: string | null;
    image_mode: PostImageMode;
    provider: string | null;
}

const TOPICS_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 2_500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isTopicIdea = (value: unknown): value is PostAiTopicIdea =>
    isRecord(value) &&
    typeof value.title === 'string' &&
    typeof value.angle === 'string' &&
    typeof value.hook === 'string' &&
    typeof value.key_trend === 'string';

const isGeneration = (value: unknown): value is PostAiGeneration =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.status === 'string' &&
    typeof value.label === 'string' &&
    typeof value.progress === 'number' &&
    typeof value.is_terminal === 'boolean' &&
    (value.result === null || isRecord(value.result));

const unwrapData = (payload: unknown): unknown => {
    if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('The AI studio returned an unexpected payload.');
    }

    return payload.data;
};

const readGeneration = (payload: unknown): PostAiGeneration => {
    const data = unwrapData(payload);

    if (!isGeneration(data)) {
        throw new Error('The AI studio returned a generation this client cannot read.');
    }

    return data;
};

const suggestTopics = async (input: SuggestTopicsInput): Promise<PostAiTopicIdea[]> => {
    const data = unwrapData(
        await requestJson('/posts/ai/topics', {
            method: 'POST',
            body: input,
            timeoutMs: TOPICS_TIMEOUT_MS,
        }),
    );

    if (!Array.isArray(data) || !data.every(isTopicIdea)) {
        throw new Error('The AI studio returned topics this client cannot read.');
    }

    return data;
};

export function usePostAiStudio() {
    const generationUuid = shallowRef<string | null>(null);
    const visibility = useDocumentVisibility();
    const topics = useMutation({ mutation: suggestTopics });
    const start = useMutation({
        mutation: async (input: StartGenerationInput) =>
            readGeneration(
                await requestJson('/posts/ai/generate', { method: 'POST', body: input }),
            ),
        onSuccess: (generation) => {
            generationUuid.value = generation.uuid;
        },
    });

    const generation = useQuery(() => {
        const uuid = generationUuid.value;

        return {
            key: ['post-ai', 'generation', uuid],
            query: async ({ signal }): Promise<PostAiGeneration> =>
                readGeneration(await requestJson(`/posts/ai/generations/${uuid}`, { signal })),
            // A hidden tab does not poll.
            enabled: uuid !== null && visibility.value === 'visible',
            staleTime: 0,
            gcTime: 300_000,
            autoRefetch: (state) =>
                !shouldStopPolling(state) && state.data?.is_terminal === false
                    ? POLL_INTERVAL_MS
                    : false,
        };
    });

    const record = computed(() =>
        generationUuid.value === null ? undefined : generation.data.value,
    );
    const isStarting = computed(() => start.asyncStatus.value === 'loading');

    return {
        topicIdeas: topics.data,
        topicsError: topics.error,
        isResearching: computed(() => topics.asyncStatus.value === 'loading'),
        findTopics: (input: SuggestTopicsInput) => topics.mutate(input),
        generate: (input: StartGenerationInput) => start.mutate(input),
        startError: start.error,
        generation: record,
        statusError: computed(() =>
            generationUuid.value === null ? null : generation.error.value,
        ),
        isGenerating: computed(() => isStarting.value || record.value?.is_terminal === false),
        reset: () => {
            generationUuid.value = null;
            start.reset();
            topics.reset();
        },
    };
}
