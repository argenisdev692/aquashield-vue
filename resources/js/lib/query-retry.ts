/**
 * When a failed query is worth asking again. Only queries retry: the plugin
 * never repeats a mutation, so a write cannot be duplicated.
 */
import { HttpRequestError } from '@/lib/http';

const MAX_RETRIES = 2;

/* A dropped network, a timeout or a server fault. Anything else repeats itself. */
export const isTransientFailure = (error: unknown): boolean => {
    if (error instanceof HttpRequestError) {
        return error.status === 0 || error.status >= 500;
    }

    // `fetch` rejects with a TypeError when the network drops.
    return (
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === 'TimeoutError')
    );
};

/*
 * For `autoRefetch`: a refusal (session, permission, throttle, bad payload) would
 * only repeat itself, but a server restart or a dropped network passes.
 */
export const shouldStopPolling = (state: { status: string; error: unknown }): boolean =>
    state.status === 'error' && !isTransientFailure(state.error);

/** The plugin waits 1 s, then 2 s. */
export const QUERY_RETRY = {
    retry: (failures: number, error: unknown): boolean =>
        failures < MAX_RETRIES && isTransientFailure(error),
};
