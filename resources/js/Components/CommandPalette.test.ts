// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Search } from '@lucide/vue';
import { a11yViolations } from '@/test/a11y';
import type { Command } from '@/lib/commands';
import CommandPalette from './CommandPalette.vue';

/** ArrowDown past the fold must never select a row the user cannot see. */
const commands: Command[] = Array.from({ length: 12 }, (_, index) => ({
    id: `command-${index}`,
    group: index < 6 ? 'Go to' : 'Preferences',
    label: `Destination ${index}`,
    icon: Search,
    run: vi.fn<() => void>(),
}));

const scrollIntoView = vi.fn<() => void>();

beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
    scrollIntoView.mockClear();
});

enableAutoUnmount(afterEach);

const render = async () => {
    mount(CommandPalette, { attachTo: document.body, props: { open: true, commands } });
    await flushPromises();

    return document.querySelector<HTMLInputElement>('[role="combobox"]')!;
};

const press = async (input: HTMLInputElement, key: string) => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await flushPromises();
};

const selected = (): HTMLElement => {
    const options = document.querySelectorAll<HTMLElement>('[role="option"][aria-selected="true"]');
    expect(options).toHaveLength(1);

    return options[0]!;
};

describe('CommandPalette', () => {
    it('exposes a focused combobox that owns the active option', async () => {
        const input = await render();

        expect(document.activeElement).toBe(input);
        expect(input.getAttribute('aria-activedescendant')).toBe(selected().id);
    });

    it('scrolls the active option into view as the keyboard moves', async () => {
        const input = await render();

        for (let step = 0; step < 9; step += 1) {
            await press(input, 'ArrowDown');
        }

        expect(selected().textContent).toContain('Destination 9');
        expect(scrollIntoView).toHaveBeenCalled();
    });

    it('wraps from the first option to the last', async () => {
        const input = await render();

        await press(input, 'ArrowUp');

        expect(selected().textContent).toContain('Destination 11');
    });

    it('has grouped options and no structural violations', async () => {
        await render();

        expect(document.querySelectorAll('[role="listbox"] [role="group"]')).toHaveLength(2);
        expect(await a11yViolations(document.body)).toEqual([]);
    });
});
