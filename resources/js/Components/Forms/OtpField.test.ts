// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import OtpField from './OtpField.vue';

let wrapper: VueWrapper;

afterEach(() => wrapper.unmount());

const render = (initial = '') => {
    wrapper = mount(OtpField, {
        attachTo: document.body,
        props: {
            label: 'Sign-in code',
            name: 'code',
            modelValue: initial,
            'onUpdate:modelValue': (value: string) => void wrapper.setProps({ modelValue: value }),
        },
    });

    return wrapper;
};

const slots = () => wrapper.findAll<HTMLInputElement>('input[type="text"]');
const values = () => slots().map((slot) => slot.element.value);

describe('OtpField', () => {
    it('keeps the whole code in the named hidden input', () => {
        render('123456');

        const hidden = wrapper.find<HTMLInputElement>('input[type="hidden"]').element;

        expect(hidden.name).toBe('code');
        expect(hidden.value).toBe('123456');
        expect(values()).toEqual(['1', '2', '3', '4', '5', '6']);
    });

    it('distributes a multi-character value and reports completion', async () => {
        render();

        await slots()[0]!.setValue('123456');
        await flushPromises();

        expect(values()).toEqual(['1', '2', '3', '4', '5', '6']);
        expect(wrapper.emitted('complete')).toEqual([['123456']]);
    });

    it('distributes a pasted code from the focused slot', async () => {
        render();

        await slots()[0]!.trigger('paste', { clipboardData: { getData: () => '654321' } });
        await flushPromises();

        expect(values()).toEqual(['6', '5', '4', '3', '2', '1']);
    });

    it('replaces a filled slot when the new digit is typed without selecting', async () => {
        render('123456');

        await slots()[2]!.setValue('39');
        await flushPromises();

        expect(values()).toEqual(['1', '2', '9', '4', '5', '6']);
    });

    it('replaces the whole code when it is pasted into a later slot', async () => {
        render('12');

        await slots()[3]!.trigger('paste', { clipboardData: { getData: () => '654321' } });
        await flushPromises();

        expect(values()).toEqual(['6', '5', '4', '3', '2', '1']);
    });

    it('never shifts later digits into a cleared slot', async () => {
        render('123456');

        await slots()[2]!.setValue('');
        await flushPromises();

        expect(values()).toEqual(['1', '2', '', '', '', '']);
    });

    it('clears the previous slot on Backspace from an empty slot', async () => {
        render('12');

        await slots()[2]!.trigger('keydown', { key: 'Backspace' });
        await flushPromises();

        expect(values()).toEqual(['1', '', '', '', '', '']);
    });
});
