// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressSelection, AddressSuggestion } from '@/lib/google-maps';

const { createAutocompleteSessionToken, fetchAddressSuggestions, toAddressSelection } = vi.hoisted(
    () => ({
        createAutocompleteSessionToken: vi.fn<() => Promise<unknown>>(),
        fetchAddressSuggestions: vi.fn<(...args: unknown[]) => Promise<AddressSuggestion[]>>(),
        toAddressSelection: vi.fn<(suggestion: AddressSuggestion) => Promise<AddressSelection>>(),
    }),
);

vi.mock('@/lib/google-maps', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/google-maps')>()),
    createAutocompleteSessionToken,
    fetchAddressSuggestions,
    toAddressSelection,
}));

import AddressAutocompleteField from './AddressAutocompleteField.vue';

const suggestion = {
    id: 'place-1',
    main_text: '123 Main St',
    secondary_text: 'Dallas, TX',
    prediction: {} as google.maps.places.PlacePrediction,
} satisfies AddressSuggestion;

const selection: AddressSelection = {
    address: '123 Main St',
    formatted_address: '123 Main St, Dallas, TX 75201',
    zip_code: '75201',
    city: 'Dallas',
    state: 'TX',
    country: 'United States',
    latitude: 32.7767,
    longitude: -96.797,
};

beforeEach(() => {
    vi.useFakeTimers();
    createAutocompleteSessionToken.mockReset().mockResolvedValue({});
    fetchAddressSuggestions.mockReset().mockResolvedValue([suggestion]);
    toAddressSelection.mockReset();
});

afterEach(() => vi.useRealTimers());

describe('AddressAutocompleteField selection races', () => {
    it('ignores a Place Details result after the user has typed a newer address', async () => {
        let resolveSelection: ((value: AddressSelection) => void) | undefined;
        toAddressSelection.mockImplementationOnce(
            () => new Promise<AddressSelection>((resolve) => (resolveSelection = resolve)),
        );

        const wrapper = mount(AddressAutocompleteField, {
            attachTo: document.body,
            props: {
                label: 'Street address',
                name: 'address',
                apiKey: 'test-key',
                modelValue: '',
                'onUpdate:modelValue': (value: string) =>
                    void wrapper.setProps({ modelValue: value }),
            },
        });
        const input = wrapper.find<HTMLInputElement>('input[role="combobox"]');

        input.element.focus();
        await input.setValue('123 Main');
        await vi.advanceTimersByTimeAsync(300);
        await wrapper.find('[role="option"]').trigger('click');
        await input.setValue('456 New St');

        resolveSelection?.(selection);
        await flushPromises();

        expect(input.element.value).toBe('456 New St');
        expect(wrapper.emitted('addressSelect')).toBeUndefined();
        wrapper.unmount();
    });
});

describe('AddressAutocompleteField pending search', () => {
    it('does not pick a hidden suggestion while a newer search is pending', async () => {
        const wrapper = mount(AddressAutocompleteField, {
            attachTo: document.body,
            props: {
                label: 'Street address',
                name: 'address',
                apiKey: 'test-key',
                modelValue: '',
                'onUpdate:modelValue': (value: string) =>
                    void wrapper.setProps({ modelValue: value }),
            },
        });
        const input = wrapper.find<HTMLInputElement>('input[role="combobox"]');

        input.element.focus();
        await input.setValue('123 Main');
        await vi.advanceTimersByTimeAsync(300);
        expect(wrapper.find('[role="option"]').exists()).toBe(true);

        // The next search is in flight, so the earlier answers are no longer listed.
        fetchAddressSuggestions.mockImplementationOnce(() => new Promise(() => undefined));
        await input.setValue('123 Main St');
        await vi.advanceTimersByTimeAsync(300);
        await input.trigger('keydown', { key: 'ArrowDown' });
        await input.trigger('keydown', { key: 'Enter' });

        expect(wrapper.find('[role="option"]').exists()).toBe(false);
        expect(toAddressSelection).not.toHaveBeenCalled();
        expect(input.attributes('aria-activedescendant')).toBeUndefined();
    });
});
