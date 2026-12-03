// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import StickyFormBar from './StickyFormBar.vue';

/**
 * Every action the bar can render shares the design-system action height: a
 * secondary left at the default `h-8` looks visibly shorter than the CTA.
 */
const render = (submitLabel?: string) =>
    mount(StickyFormBar, {
        props: {
            summary: 'Profile · 2 roles',
            isDirty: true,
            processing: false,
            cancelLabel: 'Cancel',
            discardable: true,
            submitLabel,
        },
    });

describe('StickyFormBar', () => {
    it.each([undefined, 'Create user'])('keeps one action height (%s)', (label) => {
        const buttons = render(label).findAll('button');

        expect(buttons.map((button) => button.text())).toEqual([
            'Discard',
            'Cancel',
            label ?? 'Save changes',
        ]);
        expect(buttons.every((button) => button.classes().includes('h-11'))).toBe(true);
    });

    it('submits only from the primary action', () => {
        const types = render()
            .findAll('button')
            .map((button) => button.attributes('type'));

        expect(types).toEqual(['button', 'button', 'submit']);
    });
});
