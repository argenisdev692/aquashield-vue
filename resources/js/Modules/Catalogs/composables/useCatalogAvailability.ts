/**
 * Debounced "is this name or phone already used?" check, shared by the create and
 * edit forms of every reference catalogue.
 *
 * The server stays authoritative (FormRequest and unique index). `taken` means a
 * submit would be rejected; `warning` means another record shares the phone and
 * the save is still allowed.
 */
import { computed, onWatcherCleanup, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';

const DEBOUNCE_MS = 375;
const MIN_PHONE_DIGITS = 10;

export type CatalogResource =
    | 'alliance-companies'
    | 'cause-of-losses'
    | 'insurance-companies'
    | 'mortgage-companies'
    | 'public-companies'
    | 'service-categories'
    | 'type-damages';

export type CatalogField = 'name' | 'phone';

export type CatalogAvailabilityState =
    'idle' | 'checking' | 'available' | 'taken' | 'warning' | 'error';

export interface CatalogFieldAvailability {
    state: CatalogAvailabilityState;
    message: string;
}

type AvailabilityResponse = Shared.Application.DTOs.CatalogAvailabilityData;

const IDLE: CatalogFieldAvailability = { state: 'idle', message: '' };
const CHECKING: CatalogFieldAvailability = { state: 'checking', message: 'Checking…' };
const FAILED: CatalogFieldAvailability = {
    state: 'error',
    message: 'Could not verify availability. Try again.',
};

const isResponse = (value: unknown): value is AvailabilityResponse =>
    typeof value === 'object' &&
    value !== null &&
    'available' in value &&
    typeof value.available === 'boolean' &&
    'blocking' in value &&
    typeof value.blocking === 'boolean' &&
    'message' in value &&
    typeof value.message === 'string';

export const catalogAvailabilityQuery = defineQueryOptions(
    ({
        resource,
        field,
        value,
        ignoreUuid,
    }: {
        resource: CatalogResource;
        field: CatalogField;
        value: string;
        ignoreUuid: string | null;
    }) => ({
        key: ['catalogs', resource, 'availability', field, value, ignoreUuid],
        query: async ({ signal }): Promise<AvailabilityResponse> => {
            const params = new URLSearchParams({ field, value });

            if (ignoreUuid !== null) {
                params.set('ignore_uuid', ignoreUuid);
            }

            const payload = await requestJson(`/${resource}/availability?${params.toString()}`, {
                signal,
            });

            if (!isResponse(payload)) {
                throw new Error('Unexpected availability response.');
            }

            return payload;
        },
        // Colleagues create records too: an answer goes stale quickly.
        staleTime: 10_000,
        gcTime: 60_000,
        refetchOnWindowFocus: false,
    }),
);

export function useCatalogAvailability(
    resource: CatalogResource,
    field: CatalogField,
    value: MaybeRefOrGetter<string>,
    ignoreUuid: string | null = null,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const normalized = computed(() => toValue(value).trim());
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

    const relevant = computed(() => {
        if (!toValue(enabled) || normalized.value === '') {
            return false;
        }

        // A half-typed number would only match by accident.
        return field === 'name' || normalized.value.replace(/\D/g, '').length >= MIN_PHONE_DIGITS;
    });

    const query = useQuery(() => ({
        ...catalogAvailabilityQuery({ resource, field, value: debounced.value, ignoreUuid }),
        // A debounce that has not caught up would query the previous word.
        enabled: relevant.value && debounced.value === normalized.value,
    }));

    return computed<CatalogFieldAvailability>(() => {
        // Never answer for the previous word.
        if (!relevant.value || debounced.value !== normalized.value) {
            return IDLE;
        }

        if (query.state.value.status === 'error') {
            return FAILED;
        }

        const data = query.data.value;

        if (data === undefined) {
            return CHECKING;
        }

        if (data.available) {
            return { state: 'available', message: data.message };
        }

        return { state: data.blocking ? 'taken' : 'warning', message: data.message };
    });
}
