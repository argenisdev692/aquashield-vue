// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderComposable } from '@/test/composable';
import { useZodForm } from './forms';

/**
 * Regression carried over from the React app: a single field write must merge
 * into the payload, never replace it.
 */
const schema = z.object({
    first_name: z.string().min(1, 'Enter a first name'),
    last_name: z.string(),
    email: z.string().email('Enter a valid email address'),
    zip_code: z.string(),
    city: z.string(),
});

const initial = {
    first_name: 'Ana',
    last_name: 'Diaz',
    email: 'ana@example.com',
    zip_code: '',
    city: '',
};

const harness = () => renderComposable(() => useZodForm({ initial, schema })).result;

describe('useZodForm field writes', () => {
    it('merges a single field instead of replacing the payload', () => {
        const form = harness();

        form.setField('first_name', 'Ana María');

        expect(form.form.data()).toEqual({ ...initial, first_name: 'Ana María' });
    });

    it('exposes nested array errors and clears them with the array field', () => {
        const nestedSchema = z.object({
            items: z.array(z.object({ title: z.string().min(1, 'Required') })),
        });
        const { result: form } = renderComposable(() =>
            useZodForm({ initial: { items: [{ title: '' }] }, schema: nestedSchema }),
        );

        form.submit(() => undefined);

        expect(form.clientErrors.value.items).toBe('Required');
        expect(form.nestedErrors.value['items.0.title']).toBe('Required');
        expect(form.fieldError('items.0.title')).toBe('Required');
        expect(form.submitAttempts.value).toBe(1);

        form.setField('items', [{ title: 'Fixed' }]);

        expect(form.clientErrors.value.items).toBeUndefined();
        expect(form.nestedErrors.value['items.0.title']).toBeUndefined();
    });

    it('keeps the messages of the rows a partial list write did not touch', () => {
        const nestedSchema = z.object({
            items: z.array(z.object({ title: z.string().min(1, 'Required') })),
        });
        const { result: form } = renderComposable(() =>
            useZodForm({
                initial: { items: [{ title: '' }, { title: '' }] },
                schema: nestedSchema,
            }),
        );
        form.submit(() => undefined);
        form.form.setError({ 'items.0.title': 'Taken', 'items.1.title': 'Taken' } as never);

        form.setFieldAt('items', [{ title: 'Fixed' }, { title: '' }], ['items.0.title']);

        expect(form.form.items[0]?.title).toBe('Fixed');
        expect(form.clientErrors.value.items).toBeUndefined();
        expect(form.fieldError('items.0.title')).toBeUndefined();
        expect(form.fieldError('items.1.title')).toBe('Required');
        expect(form.form.errors).toEqual({ 'items.1.title': 'Taken' });
    });

    it('applies a multi-field patch in one write', () => {
        const form = harness();

        form.setFields({ zip_code: '08001', city: 'Barcelona' });

        expect(form.form.data()).toEqual({ ...initial, zip_code: '08001', city: 'Barcelona' });
    });

    it('clears two client errors in one atomic update', () => {
        const form = harness();

        form.setFields({ first_name: '', email: 'not-an-email' });
        form.touch('first_name');
        form.touch('email');

        expect(form.errors.value.first_name).toBe('Enter a first name');
        expect(form.errors.value.email).toBe('Enter a valid email address');

        form.setFields({ first_name: 'Ana', email: 'ana@example.com' });

        expect(form.hasErrors.value).toBe(false);
    });

    it('flattens a named server error bag and clears it with its field', () => {
        const form = harness();

        form.form.setError({ updatePassword: { email: 'Taken' } } as never);

        expect(form.errors.value.email).toBe('Taken');

        form.clearError('email');

        expect(form.errors.value.email).toBeUndefined();
    });
});
