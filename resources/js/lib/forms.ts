/**
 * useZodForm — the form engine.
 *
 * Inertia owns the request and the server-side error bag; Zod owns the client
 * contract. Built on `@inertiajs/vue3`'s `useForm` and Zod validation.
 *
 * The contract:
 *   const { form, errors, submit, touch, clearError } = useZodForm({ initial, schema })
 *
 * - `form` is Inertia's reactive form: bind fields with `v-model="form.email"`.
 * - `errors` merges server errors (authoritative) with client errors.
 * - `touch(name)` runs on blur and validates that field only.
 * - `clearError(name)` runs on input, so an error disappears when the user acts.
 * - `submit(action)` validates everything, then runs the Inertia call.
 */
import {
    computed,
    nextTick,
    onWatcherCleanup,
    shallowRef,
    toValue,
    watch,
    type ComputedRef,
    type MaybeRefOrGetter,
    type Ref,
} from 'vue';
import { useForm, type InertiaForm } from '@inertiajs/vue3';
import type { FormDataKeys, FormDataType } from '@inertiajs/core';
import type { ZodType } from 'zod';
import { HttpRequestError, userMessage } from '@/lib/http';

export type FormValues = Record<string, unknown>;

export type FormErrorMap = Partial<Record<string, string>>;

export interface UseZodFormOptions<T extends FormDataType<T>> {
    initial: T;
    schema: ZodType<T>;
}

type FieldName<T> = Extract<keyof T, string>;

export interface ZodForm<T extends FormDataType<T>> {
    form: InertiaForm<T>;
    errors: ComputedRef<FormErrorMap>;
    /** Dotted-path client errors (`items.0.title`). */
    nestedErrors: Readonly<Ref<FormErrorMap>>;
    clientErrors: Readonly<Ref<FormErrorMap>>;
    hasErrors: ComputedRef<boolean>;
    /** Increments on every `submit()`; the error summary focuses on it. */
    submitAttempts: Readonly<Ref<number>>;
    fieldError: (field: string) => string | undefined;
    validate: () => boolean;
    validateField: (field: FieldName<T>) => boolean;
    touch: (field: FieldName<T>) => void;
    clearError: (field: FieldName<T>) => void;
    clearErrors: (fields: readonly string[]) => void;
    setField: <K extends FieldName<T>>(field: K, value: T[K]) => void;
    /** Writes part of a list; only the messages of `changed` (`items.0.rate`) go. */
    setFieldAt: <K extends FieldName<T>>(field: K, value: T[K], changed: readonly string[]) => void;
    setFields: (patch: Partial<T>) => void;
    submit: (action: () => void) => void;
}

/**
 * Focus one control by its `name` attribute.
 *
 * `CSS.escape` keeps a dotted or bracketed field name (`user.email`,
 * `items[0]`) from breaking the selector. Shared by `FormErrorSummary`'s
 * per-field links and the overlay kit so there is one selector, not three.
 */
export function focusFieldByName(field: string): void {
    const escaped = CSS.escape(field);
    const selectTrigger = document.querySelector<HTMLElement>(`[data-field="${escaped}"]`);
    const control =
        selectTrigger ??
        document.querySelector<HTMLElement>(`[name="${escaped}"]`) ??
        document.querySelector<HTMLElement>(`[name^="${escaped}."]`);

    control?.focus();
}

const firstMessage = (raw: unknown): string | undefined => {
    if (typeof raw === 'string' && raw !== '') {
        return raw;
    }

    if (Array.isArray(raw)) {
        return raw.find((value): value is string => typeof value === 'string' && value !== '');
    }

    return undefined;
};

const isErrorBag = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Drops these exact keys; keeps identity if none was there. */
const withoutKeys = (current: FormErrorMap, keys: readonly string[]): FormErrorMap =>
    keys.some((key) => key in current)
        ? Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key)))
        : current;

/** Drops the given fields and their dotted children; keeps identity if nothing matched. */
const withoutFields = (current: FormErrorMap, fields: readonly string[]): FormErrorMap =>
    withoutKeys(
        current,
        Object.keys(current).filter((key) =>
            fields.some((field) => key === field || key.startsWith(`${field}.`)),
        ),
    );

export function useZodForm<T extends FormDataType<T>>(options: UseZodFormOptions<T>): ZodForm<T> {
    const { schema, initial } = options;

    const form = useForm<T>(initial);

    const clientErrors = shallowRef<FormErrorMap>({});
    const nestedErrors = shallowRef<FormErrorMap>({});
    const submitAttempts = shallowRef(0);

    const serverErrors = (): Record<string, unknown> => form.errors as Record<string, unknown>;

    /*
     * Fortify validates profile, password and 2FA writes with named bags
     * (`updateProfileInformation`, `updatePassword`,
     * `confirmTwoFactorAuthentication`). Inertia shares those as
     * `{ bagName: { field: message } }`, while a default-bag 422 arrives as
     * `{ field: message }`. Flatten both shapes so the field kit and the error
     * summary always receive a field-keyed map.
     */
    const errors = computed<FormErrorMap>(() => {
        const merged: FormErrorMap = {};

        for (const [key, raw] of Object.entries(serverErrors())) {
            const message = firstMessage(raw);

            if (message !== undefined) {
                merged[key] = message;
                continue;
            }

            if (!isErrorBag(raw)) {
                continue;
            }

            for (const [field, nestedRaw] of Object.entries(raw)) {
                const nestedMessage = firstMessage(nestedRaw);

                if (nestedMessage !== undefined && merged[field] === undefined) {
                    merged[field] = nestedMessage;
                }
            }
        }

        for (const [key, value] of Object.entries(clientErrors.value)) {
            if (value !== undefined && merged[key] === undefined) {
                merged[key] = value;
            }
        }

        return merged;
    });

    const validate = (): boolean => {
        const result = schema.safeParse(form.data());

        if (result.success) {
            clientErrors.value = {};
            nestedErrors.value = {};

            return true;
        }

        const next: FormErrorMap = {};
        const nested: FormErrorMap = {};

        for (const issue of result.error.issues) {
            const key = issue.path[0];

            if (typeof key !== 'string') {
                continue;
            }

            next[key] ??= issue.message;

            if (issue.path.length > 1) {
                nested[issue.path.map(String).join('.')] ??= issue.message;
            }
        }

        clientErrors.value = next;
        nestedErrors.value = nested;

        return false;
    };

    const validateField = (field: FieldName<T>): boolean => {
        const result = schema.safeParse(form.data());
        const message = result.success
            ? undefined
            : result.error.issues.find((issue) => String(issue.path[0]) === field)?.message;

        if (message === undefined) {
            clientErrors.value = withoutFields(clientErrors.value, [field]);
            nestedErrors.value = withoutFields(nestedErrors.value, [field]);

            return true;
        }

        if (clientErrors.value[field] !== message) {
            clientErrors.value = { ...clientErrors.value, [field]: message };
        }

        return false;
    };

    const clearErrors = (fields: readonly string[]): void => {
        if (fields.length === 0) {
            return;
        }

        clientErrors.value = withoutFields(clientErrors.value, fields);
        nestedErrors.value = withoutFields(nestedErrors.value, fields);

        const stale = new Set<string>(fields);

        /*
         * Scope the server-error clear to these fields. A Fortify named bag
         * arrives as `{ bag: { field: message } }`, so clearing the field alone
         * is a silent no-op for it — the flattening above would show the message
         * forever. Clear the owning bag, the smallest scope Inertia exposes.
         */
        for (const [key, raw] of Object.entries(serverErrors())) {
            const ownsField = isErrorBag(raw) && fields.some((field) => Object.hasOwn(raw, field));

            if (ownsField || fields.some((field) => key.startsWith(`${field}.`))) {
                stale.add(key);
            }
        }

        form.clearErrors(...([...stale] as FormDataKeys<T>[]));
    };

    const clearError = (field: FieldName<T>): void => clearErrors([field]);

    /** One atomic write for an address selection (seven fields, one render). */
    const setFields = (patch: Partial<T>): void => {
        Object.assign(form, patch);
        clearErrors(Object.keys(patch));
    };

    const setField = <K extends FieldName<T>>(field: K, value: T[K]): void => {
        Object.assign(form, { [field]: value });
        clearError(field);
    };

    /**
     * A write to part of a list. `setField` drops every message under the field,
     * which hides the errors of the rows that were not touched; this drops the
     * list's own message and those of `changed` only.
     */
    const setFieldAt = <K extends FieldName<T>>(
        field: K,
        value: T[K],
        changed: readonly string[],
    ): void => {
        Object.assign(form, { [field]: value });
        clientErrors.value = withoutKeys(clientErrors.value, [field]);
        nestedErrors.value = withoutKeys(nestedErrors.value, changed);

        const stale = Object.keys(serverErrors()).filter(
            (key) => key === field || changed.includes(key),
        );

        // Without arguments `clearErrors` would drop the whole bag.
        if (stale.length > 0) {
            form.clearErrors(...(stale as FormDataKeys<T>[]));
        }
    };

    /*
     * `submit` does not focus here: the `aria-invalid` attributes are not in the
     * DOM yet. `FormErrorSummary` or `useFocusFirstInvalid` focuses once the
     * errors render, which also covers a server 422 arriving after the visit.
     */
    const submit = (action: () => void): void => {
        // Enter bypasses a disabled button; the form state is the real guard.
        if (form.processing) {
            return;
        }

        submitAttempts.value += 1;

        if (validate()) {
            action();
        }
    };

    return {
        form,
        errors,
        nestedErrors,
        clientErrors,
        hasErrors: computed(() => Object.keys(errors.value).length > 0),
        submitAttempts,
        fieldError: (field) => nestedErrors.value[field] ?? errors.value[field],
        validate,
        validateField,
        touch: (field) => void validateField(field),
        clearError,
        clearErrors,
        setField,
        setFieldAt,
        setFields,
        submit,
    };
}

/**
 * Focus for a form that shows its errors only beside the fields: after a submit,
 * the first invalid control (or the form's `FormAlert`). A server answer that
 * arrives later does not pull the user out of a field they are typing in. Only
 * multi-section screens use `FormErrorSummary`, which does its own focusing.
 */
export function useFocusFirstInvalid(
    submitAttempts: Readonly<Ref<number>>,
    errors: Readonly<Ref<FormErrorMap>>,
): void {
    let awaitingServer = false;

    const focusFirst = (): void => {
        void nextTick(() =>
            document
                .querySelector<HTMLElement>('[data-form-alert], [aria-invalid="true"]')
                ?.focus(),
        );
    };

    const isTextEntry = (element: Element | null): boolean =>
        element?.matches('input, textarea, select, [contenteditable="true"]') ?? false;

    watch(
        () => [submitAttempts.value, Object.keys(errors.value).length] as const,
        ([attempts, count], [previousAttempts, previousCount]) => {
            if (attempts > previousAttempts) {
                awaitingServer = count === 0;

                if (count > 0) {
                    focusFirst();
                }

                return;
            }

            if (awaitingServer && previousCount === 0 && count > 0) {
                awaitingServer = false;

                if (!isTextEntry(document.activeElement)) {
                    focusFirst();
                }
            }
        },
    );
}

/**
 * For a form that is `inert` while saving, which drops focus to `<body>`. When
 * the save comes back without leaving the page, focus the message that explains
 * why: the first `role="alert"` inside `alerts`. A successful save redirects, so
 * the form unmounts and there is nothing to find.
 */
export function useFocusOnRejection(
    processing: MaybeRefOrGetter<boolean>,
    alerts: () => HTMLElement | null,
): void {
    watch(
        () => toValue(processing),
        (busy, wasBusy) => {
            if (!busy && wasBusy) {
                void nextTick(() =>
                    alerts()?.querySelector<HTMLElement>('[role="alert"]')?.focus(),
                );
            }
        },
    );
}

/**
 * Warn before a full page unload while a form has unsaved changes.
 *
 * Inertia's SPA navigation does not fire `beforeunload`; this covers tab close,
 * reload and external links. A dialog-based SPA guard belongs to the page that
 * owns the form (`lib/leave-guard.ts`).
 */
export function useUnsavedChangesWarning(isDirty: MaybeRefOrGetter<boolean>): void {
    watch(
        () => toValue(isDirty),
        (dirty) => {
            if (!dirty) {
                return;
            }

            const handler = (event: BeforeUnloadEvent): void => {
                event.preventDefault();
                event.returnValue = '';
            };

            window.addEventListener('beforeunload', handler);
            // Runs on the next change and when the owning scope stops.
            onWatcherCleanup(() => window.removeEventListener('beforeunload', handler));
        },
        { immediate: true },
    );
}

/**
 * The 422 bag a JSON write produces, in the shape the form kit renders.
 *
 * `requestJson` throws `HttpRequestError` with Laravel's field bag for a
 * validation failure; anything else (a 429 with no body, a dropped connection
 * surfacing as `TypeError`) is not field-specific and belongs in the dialog's
 * alert region instead.
 */
export interface ServerErrorState {
    readonly fieldErrors: Readonly<Record<string, string>>;
    readonly serverError: string | null;
}

/** The idle state, so "no error" is one named value. */
export const NO_SERVER_ERROR: ServerErrorState = { fieldErrors: {}, serverError: null };

export function serverErrorFrom(cause: unknown, fallback: string): ServerErrorState {
    if (cause instanceof HttpRequestError) {
        const fieldErrors = { ...cause.fieldErrors };

        return {
            fieldErrors,
            serverError: Object.keys(fieldErrors).length === 0 ? cause.message : null,
        };
    }

    return { fieldErrors: {}, serverError: userMessage(cause, fallback) };
}
