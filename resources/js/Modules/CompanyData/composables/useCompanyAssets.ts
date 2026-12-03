/**
 * Brand-asset transport for the company profile page. Assets are multipart
 * writes to `/company-data/assets/{asset}`, apart from the Inertia form, and the
 * server answers with every resolved URL.
 */
import { onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { xsrfToken } from '@/lib/http';

export type CompanyAssetKind = Modules.CompanyData.Enums.CompanyAsset;
export type CompanyAssets = Modules.CompanyData.Data.CompanyAssetsDto;

const ENDPOINT = '/company-data/assets';
const REQUEST_TIMEOUT_MS = 30_000;

/** Error carrying the message the server wants the user to read. */
export class CompanyAssetRequestError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CompanyAssetRequestError';
    }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

/** A canvas data URL as the PNG file the asset endpoint expects. */
export function signatureDataUrlToFile(dataUrl: string, filename = 'signature.png'): File {
    const [header, payload] = dataUrl.split(',');
    const mime = /^data:(image\/[a-z0-9.+-]+)/i.exec(header ?? '')?.[1] ?? 'image/png';
    const binary = atob(payload ?? '');
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    return new File([bytes], filename, { type: mime });
}

const isNullableString = (value: unknown): value is string | null =>
    value === null || typeof value === 'string';

const isCompanyAssets = (value: unknown): value is CompanyAssets =>
    isRecord(value) &&
    isNullableString(value.logo_url) &&
    isNullableString(value.logo_white_url) &&
    isNullableString(value.mark_url) &&
    isNullableString(value.signature_url);

function messageFrom(payload: unknown, status: number): string {
    if (status === 419) {
        return 'Your session expired. Reload the page and try again.';
    }

    // A 5xx body may carry an exception message; never surface it (same rule
    // as lib/http.ts). Field errors and 4xx copy are app-authored.
    if (status < 500 && isRecord(payload)) {
        const errors = payload.errors;

        if (isRecord(errors) && Array.isArray(errors.file) && typeof errors.file[0] === 'string') {
            return errors.file[0];
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    }

    return 'The upload failed. Try again.';
}

export function useCompanyAssets(initial: MaybeRefOrGetter<CompanyAssets>) {
    const assets = shallowRef<CompanyAssets>(toValue(initial));
    /** The kind in flight, so one upload disables the rest. */
    const pending = shallowRef<CompanyAssetKind | null>(null);
    const error = shallowRef<string | null>(null);

    // A page visit re-signs the URLs; follow it instead of keeping expired ones.
    watch(
        () => toValue(initial),
        (next) => {
            assets.value = next;
        },
    );

    let inFlight: AbortController | null = null;
    let disposed = false;

    onScopeDispose(() => {
        disposed = true;
        inFlight?.abort();
    });

    const request = async (
        kind: CompanyAssetKind,
        method: 'POST' | 'DELETE',
        body?: FormData,
    ): Promise<boolean> => {
        if (inFlight !== null) {
            return false;
        }

        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        inFlight = controller;
        pending.value = kind;
        error.value = null;

        try {
            const response = await fetch(`${ENDPOINT}/${kind}`, {
                method,
                body,
                credentials: 'same-origin',
                signal: controller.signal,
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': xsrfToken(),
                },
            });
            const payload: unknown = await response.json().catch(() => null);

            if (disposed) {
                return false;
            }

            if (!response.ok) {
                throw new CompanyAssetRequestError(messageFrom(payload, response.status));
            }

            if (!isCompanyAssets(payload)) {
                throw new CompanyAssetRequestError('The server returned an unexpected response.');
            }

            assets.value = payload;

            return true;
        } catch (caught) {
            if (disposed) {
                return false;
            }

            if (controller.signal.aborted) {
                error.value = 'The asset request timed out. Try again.';
            } else if (caught instanceof CompanyAssetRequestError) {
                error.value = caught.message;
            } else {
                error.value =
                    method === 'DELETE'
                        ? 'The asset removal failed. Try again.'
                        : 'The upload failed. Try again.';
            }

            return false;
        } finally {
            window.clearTimeout(timeout);
            inFlight = null;
            pending.value = null;
        }
    };

    const upload = (kind: CompanyAssetKind, file: File): Promise<boolean> => {
        const body = new FormData();
        body.append('file', file);

        return request(kind, 'POST', body);
    };

    const remove = (kind: CompanyAssetKind): Promise<boolean> => request(kind, 'DELETE');

    return {
        assets: readonly(assets),
        pending: readonly(pending),
        error: readonly(error),
        upload,
        remove,
    };
}
