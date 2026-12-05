/**
 * Topic suggestions and content generation. The active generation UUID is kept
 * in `sessionStorage`, so a refresh resumes polling instead of orphaning the
 * running quality loop.
 */
import { computed, onScopeDispose, shallowRef } from 'vue';
import { useMutation, useQuery } from '@pinia/colada';
import { useDocumentVisibility } from '@vueuse/core';
import { requestJson } from '@/lib/http';
import { shouldStopPolling } from '@/lib/query-retry';
import { POLL_INTERVAL_MS, SLOW_REQUEST_TIMEOUT_MS } from './constants';
import { isRecord, unwrapData } from './payload';
import { readSession, writeSession } from './session';

export type SocialMediaContent = Modules.SocialMedia.Application.DTOs.SocialMediaContentData;
type TopicIdea = Modules.SocialMedia.Application.DTOs.SocialMediaTopicIdeaData;

export interface SuggestTopicsInput {
    provider: string;
    language: string;
    niche: string;
    audience: string;
    business_goal: string;
}

export interface GenerateContentInput {
    topic: string;
    provider: string;
    language: string;
    business_goal: string;
    brand_voice: string;
    funnel_stage: string;
    angle: string;
    hook: string;
    key_trend: string;
    niche: string;
    audience: string;
    image_mode: Modules.SocialMedia.Domain.Enums.SocialMediaImageMode;
    generate_voiceover: boolean;
}

const STORAGE_KEY = 'social-media:generation-uuid';

const isTopicIdea = (value: unknown): value is TopicIdea =>
    isRecord(value) &&
    typeof value.title === 'string' &&
    typeof value.angle === 'string' &&
    typeof value.hook === 'string' &&
    typeof value.key_trend === 'string';

const readContent = (payload: unknown): SocialMediaContent => {
    const data = unwrapData(payload);

    if (
        !isRecord(data) ||
        typeof data.uuid !== 'string' ||
        typeof data.status !== 'string' ||
        typeof data.topic !== 'string'
    ) {
        throw new Error('The AI studio returned a generation this client cannot read.');
    }

    return data as unknown as SocialMediaContent;
};

export function useSocialMediaStudio() {
    const uuid = shallowRef(readSession(STORAGE_KEY));
    const visibility = useDocumentVisibility();

    const commit = (next: string | null): void => {
        uuid.value = next;
        writeSession(STORAGE_KEY, next);
    };

    let abort: AbortController | null = null;
    onScopeDispose(() => abort?.abort());

    const suggest = useMutation({
        mutation: async (input: SuggestTopicsInput) => {
            abort?.abort();
            abort = new AbortController();
            const data = unwrapData(
                await requestJson('/social-media/ai/suggest-topics', {
                    method: 'POST',
                    body: { ...input, persist: true },
                    signal: abort.signal,
                    timeoutMs: SLOW_REQUEST_TIMEOUT_MS,
                }),
            );

            if (!Array.isArray(data) || !data.every(isTopicIdea)) {
                throw new Error('The AI studio returned topics this client cannot read.');
            }

            return data;
        },
    });

    const start = useMutation({
        mutation: async (input: GenerateContentInput) =>
            readContent(
                await requestJson('/social-media/ai/generate-content', {
                    method: 'POST',
                    body: input,
                }),
            ),
        onSuccess: (content) => commit(content.uuid),
    });

    const generation = useQuery(() => {
        const id = uuid.value;

        return {
            key: ['social-media', 'generation', id],
            query: async ({ signal }): Promise<SocialMediaContent> =>
                readContent(await requestJson(`/social-media/ai/${id}/status`, { signal })),
            // A hidden tab does not poll.
            enabled: id !== null && visibility.value === 'visible',
            staleTime: 0,
            gcTime: 300_000,
            autoRefetch: (state) =>
                !shouldStopPolling(state) && state.data?.status === 'generating'
                    ? POLL_INTERVAL_MS
                    : false,
        };
    });

    const record = computed(() => (uuid.value === null ? undefined : generation.data.value));

    return {
        suggest: (input: SuggestTopicsInput) => suggest.mutateAsync(input),
        suggestError: suggest.error,
        isSuggesting: computed(() => suggest.asyncStatus.value === 'loading'),
        start: (input: GenerateContentInput) => start.mutateAsync(input),
        startError: start.error,
        /** The topic of the last start, so only its panel shows the error. */
        startedTopic: computed(() => start.variables.value?.topic),
        /** Clears the last failure; a request still in flight stays tracked. */
        resetStart: () => {
            if (start.asyncStatus.value !== 'loading') {
                start.reset();
            }
        },
        generation: record,
        generationError: computed(() => (uuid.value === null ? null : generation.error.value)),
        retryGeneration: () => void generation.refetch(),
        isGenerating: computed(
            () =>
                start.asyncStatus.value === 'loading' ||
                (uuid.value !== null &&
                    (generation.state.value.status === 'pending' ||
                        record.value?.status === 'generating')),
        ),
        reset: () => {
            commit(null);
            abort?.abort();
            suggest.reset();
            start.reset();
        },
    };
}
