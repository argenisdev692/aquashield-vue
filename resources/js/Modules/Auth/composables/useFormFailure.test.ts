import { describe, expect, it } from 'vitest';
import { useFormFailure } from './useFormFailure';

/**
 * A refused write must say why beside the form; a successful answer that is not
 * an Inertia page must not be called a failure.
 */
describe('useFormFailure', () => {
    it('explains a rate limit and cancels Inertia’s own error page', () => {
        const { failure, handlers } = useFormFailure();

        expect(handlers.onHttpException({ status: 429 })).toBe(false);
        expect(failure.value).toBe('Too many attempts. Wait a minute and try again.');
    });

    it('leaves a successful non-Inertia page to Inertia', () => {
        const { failure, handlers } = useFormFailure();

        expect(handlers.onHttpException({ status: 200 })).toBeUndefined();
        expect(failure.value).toBeNull();
    });

    it('forgets the last failure when a new attempt starts', () => {
        const { failure, handlers } = useFormFailure();
        handlers.onNetworkError();
        expect(failure.value).not.toBeNull();

        handlers.onBefore();

        expect(failure.value).toBeNull();
    });
});
