/** Re-render one network's artwork; the 120-second request can be superseded. */
import { computed, onScopeDispose } from 'vue';
import { useMutation } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { SLOW_REQUEST_TIMEOUT_MS } from './constants';
import { isRecord, unwrapData } from './payload';

type SocialMediaContent = Modules.SocialMedia.Application.DTOs.SocialMediaContentData;

export interface RegeneratePlatformImageInput {
    uuid: string;
    platform: string;
    imageMode: 'full' | 'base';
}

export function useSocialMediaPlatformImage() {
    let abort: AbortController | null = null;
    onScopeDispose(() => abort?.abort());

    const mutation = useMutation({
        mutation: async (input: RegeneratePlatformImageInput) => {
            abort?.abort();
            abort = new AbortController();
            const data = unwrapData(
                await requestJson(`/social-media/${input.uuid}/platforms/${input.platform}/image`, {
                    method: 'POST',
                    body: { image_mode: input.imageMode },
                    signal: abort.signal,
                    timeoutMs: SLOW_REQUEST_TIMEOUT_MS,
                }),
            );

            if (!isRecord(data) || !Array.isArray(data.platforms)) {
                throw new Error('The image service returned a payload this client cannot read.');
            }

            return data as unknown as SocialMediaContent;
        },
    });

    return {
        render: (input: RegeneratePlatformImageInput) => mutation.mutateAsync(input),
        isPending: computed(() => mutation.asyncStatus.value === 'loading'),
        error: mutation.error,
    };
}
