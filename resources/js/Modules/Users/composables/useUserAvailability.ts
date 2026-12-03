/**
 * Debounced uniqueness probe for the staff forms.
 *
 * The server stays authoritative (`Rule::unique`); this turns a submit-time 422
 * into an inline signal. The checked value is part of the query key, so an
 * answer for an earlier word can never be shown for the current one, and the
 * debounce sits before the key so a paused word produces one request.
 */
import { computed, onWatcherCleanup, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { emailSchema } from '@/lib/email';
import { requestJson } from '@/lib/http';
import { isUsernameFormat, isUsernameReserved } from '@/lib/username';

const DEBOUNCE_MS = 375;

export type AvailabilityState = 'idle' | 'checking' | 'available' | 'unavailable' | 'error';
export type AvailabilityField = 'username' | 'email';

export interface FieldAvailability {
    state: AvailabilityState;
    message: string;
}

type AvailabilityResponse = Modules.Users.Data.UserAvailabilityData;

const IDLE: FieldAvailability = { state: 'idle', message: '' };
const CHECKING: FieldAvailability = { state: 'checking', message: 'Checking…' };
const FAILED: FieldAvailability = {
    state: 'error',
    message: 'Could not verify availability. Try again.',
};
const RESERVED: FieldAvailability = { state: 'unavailable', message: 'That username is reserved.' };

const isResponse = (value: unknown): value is AvailabilityResponse =>
    typeof value === 'object' &&
    value !== null &&
    'available' in value &&
    typeof value.available === 'boolean' &&
    'message' in value &&
    typeof value.message === 'string';

export const userAvailabilityQuery = defineQueryOptions(
    ({
        field,
        value,
        ignoreUserUuid,
    }: {
        field: AvailabilityField;
        value: string;
        ignoreUserUuid: string | null;
    }) => ({
        key: ['users', 'availability', field, value, ignoreUserUuid],
        query: async ({ signal }): Promise<AvailabilityResponse> => {
            const params = new URLSearchParams({ field, value });

            if (ignoreUserUuid !== null && ignoreUserUuid !== '') {
                params.set('ignore_user_id', ignoreUserUuid);
            }

            const payload = await requestJson(`/users/availability?${params.toString()}`, {
                signal,
            });

            if (!isResponse(payload)) {
                throw new Error('Unexpected availability response.');
            }

            return payload;
        },
        staleTime: 30_000,
        gcTime: 300_000,
        // A throttled probe gains nothing from a focus refetch.
        refetchOnWindowFocus: false,
    }),
);

export function useUserAvailability(
    field: AvailabilityField,
    value: MaybeRefOrGetter<string>,
    ignoreUserUuid: string | null = null,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const normalized = computed(() => toValue(value).trim().toLowerCase());
    const debounced = shallowRef(normalized.value);

    watch(normalized, (next) => {
        if (next === '') {
            debounced.value = '';

            return;
        }

        const timer = window.setTimeout(() => {
            debounced.value = next;
        }, DEBOUNCE_MS);

        onWatcherCleanup(() => window.clearTimeout(timer));
    });

    const formatValid = computed(() =>
        field === 'username'
            ? isUsernameFormat(normalized.value)
            : emailSchema.safeParse(normalized.value).success,
    );
    const reserved = computed(
        () => field === 'username' && formatValid.value && isUsernameReserved(normalized.value),
    );
    const relevant = computed(
        () => toValue(enabled) && normalized.value !== '' && formatValid.value,
    );

    const query = useQuery(() => ({
        ...userAvailabilityQuery({ field, value: debounced.value, ignoreUserUuid }),
        // A debounce that has not caught up would query the previous word.
        enabled: relevant.value && !reserved.value && debounced.value === normalized.value,
    }));

    return computed<FieldAvailability>(() => {
        if (!relevant.value) {
            return IDLE;
        }

        if (reserved.value) {
            return RESERVED;
        }

        // Never answer for the previous word.
        if (debounced.value !== normalized.value) {
            return IDLE;
        }

        if (query.state.value.status === 'error') {
            return FAILED;
        }

        const data = query.data.value;

        return data === undefined
            ? CHECKING
            : { state: data.available ? 'available' : 'unavailable', message: data.message };
    });
}
