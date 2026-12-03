// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';
import { normalizePersonName, personNameSchema } from '@/lib/names';
import PersonNameField from './PersonNameField.vue';

enableAutoUnmount(afterEach);

const render = () => {
    const value = shallowRef('');
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(PersonNameField, {
                    label: 'First name',
                    name: 'first_name',
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: string) => (value.value = next),
                }),
        }),
        { attachTo: document.body },
    );
    const input = wrapper.find<HTMLInputElement>('input');

    return { value, input };
};

/** What a keystroke leaves in the box, with the caret after it. */
const type = async (
    input: ReturnType<typeof render>['input'],
    text: string,
    caret = text.length,
): Promise<void> => {
    input.element.focus();
    input.element.value = text;
    input.element.setSelectionRange(caret, caret);
    await input.trigger('input');
    await flushPromises();
};

describe('PersonNameField', () => {
    it.each([
        ['carlos', 'Carlos'],
        ['carlos manuel ', 'Carlos Manuel '],
        ['  ana2 !!maría', 'Ana María'],
        ['Carlosssssss Maaaanueel', 'Carloss Maanueel'],
        ["o'connor", "O'Connor"],
        ['d’angelo', "D'Angelo"],
        ['mary-', 'Mary-'],
        ["'-mary -- jane", 'Mary Jane'],
        ["ka'iulani", "Ka'iulani"],
    ])('shows %j as %j while typing', async (typed, shown) => {
        const { value, input } = render();

        await type(input, typed);

        expect(input.element.value).toBe(shown);
        expect(value.value).toBe(shown);
    });

    it('keeps the caret where the user is editing', async () => {
        const { input } = render();
        await type(input, 'Carlos Perez');

        // A letter inserted in the middle, then a digit that is refused.
        await type(input, 'Carxlos Perez', 4);
        expect(input.element.selectionStart).toBe(4);

        await type(input, 'Carx7los Perez', 5);
        expect(input.element.value).toBe('Carxlos Perez');
        expect(input.element.selectionStart).toBe(4);
    });

    it('tidies the name on blur', async () => {
        const { value, input } = render();
        await type(input, 'CARLOS ');

        await input.trigger('blur');

        expect(value.value).toBe('Carlos');
    });

    it('shares the contract with the server', () => {
        expect(normalizePersonName('McDonald  PEREZ')).toBe('McDonald Perez');
        expect(personNameSchema('first name').safeParse('Carlosss').success).toBe(false);
        expect(personNameSchema('first name').safeParse('Ana2').success).toBe(false);
        expect(personNameSchema('first name').safeParse('Aaron Lee').success).toBe(true);
        expect(personNameSchema('first name').safeParse("Mary-Jane O'Connor").success).toBe(true);
        expect(personNameSchema('first name').safeParse('Mary-').success).toBe(false);
        expect(normalizePersonName('mary-JANE- ')).toBe('Mary-JANE');
    });
});
