// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

type Navigate = (event: { detail: { page: { url: string } } }) => void;

const { listeners, stop } = vi.hoisted(() => ({
    listeners: [] as Navigate[],
    stop: vi.fn<() => void>(),
}));

vi.mock('@inertiajs/vue3', () => ({
    router: {
        on: (_event: string, listener: Navigate) => {
            listeners.push(listener);

            return stop;
        },
    },
}));

import { focusPageIfLost, useRouteFocus } from './route-focus';

const main = (): HTMLElement => document.querySelector('main')!;

const setup = () => renderComposable(() => useRouteFocus(main, () => '/users?page=1'));

const navigate = async (url: string): Promise<void> => {
    listeners.at(-1)!({ detail: { page: { url } } });
    await flushPromises();
};

beforeEach(() => {
    listeners.length = 0;
    stop.mockReset();
    document.body.innerHTML = '<a href="#">Leads</a><main><h1>Leads</h1><input /></main>';
    document.querySelector('a')!.focus();
});

describe('useRouteFocus', () => {
    it('moves focus to the heading of a new page', async () => {
        setup();

        await navigate('/leads');

        expect(document.activeElement).toBe(document.querySelector('h1'));
    });

    it('leaves focus alone when only the query changes', async () => {
        setup();

        await navigate('/users?page=2');

        expect(document.activeElement).toBe(document.querySelector('a'));
    });

    it('keeps a field the new page focused itself', async () => {
        setup();
        document.querySelector('input')!.focus();

        await navigate('/leads');

        expect(document.activeElement).toBe(document.querySelector('input'));
    });

    it('does not steal focus from an open dialog', async () => {
        setup();
        document.body.insertAdjacentHTML('beforeend', '<div data-slot="dialog-content"></div>');

        await navigate('/leads');

        expect(document.activeElement).toBe(document.querySelector('a'));
    });

    it('stops listening with its owner', () => {
        setup().unmount();

        // Every subscription is released, not only the first.
        expect(stop).toHaveBeenCalledTimes(listeners.length);
        expect(listeners.length).toBe(2);
    });
});

describe('a write that stays on the page', () => {
    it.each([
        ['delete', 'H1'],
        ['get', 'BODY'],
    ])('after a %s visit focus ends on %s', (method, expected) => {
        vi.useFakeTimers();
        document.body.innerHTML = '<main id="main"><h1>Zones</h1></main>';
        setup();
        const finish = listeners[0] as unknown as (event: {
            detail: { visit: { method: string } };
        }) => void;

        finish({ detail: { visit: { method } } });
        vi.runAllTimers();

        expect(document.activeElement?.tagName).toBe(expected);
        vi.useRealTimers();
    });
});

describe('focusPageIfLost', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        document.body.innerHTML = '<main id="main"><h1>Zones</h1><button>Delete</button></main>';
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('lands on the heading when the focused control was removed', () => {
        const button = document.querySelector('button')!;
        button.focus();
        button.remove();

        focusPageIfLost();
        vi.runAllTimers();

        expect(document.activeElement).toBe(document.querySelector('h1'));
    });

    it('leaves focus alone while the control is still there', () => {
        const button = document.querySelector('button')!;
        button.focus();

        focusPageIfLost();
        vi.runAllTimers();

        expect(document.activeElement).toBe(button);
    });
});
