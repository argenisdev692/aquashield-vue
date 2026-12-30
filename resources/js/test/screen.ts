/** Finds and drives what a mounted page shows, by the names a user would read. */
import { PiniaColada } from '@pinia/colada';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { nextTick, type Component } from 'vue';

/** Lets promises, the query cache and Vue's scheduler settle. */
export const settle = async (): Promise<void> => {
    for (let round = 0; round < 3; round += 1) {
        await flushPromises();
        await nextTick();
    }
};

export const renderPage = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await settle();

    return wrapper;
};

export const all = (selector: string, root: ParentNode = document.body): HTMLElement[] =>
    Array.from(root.querySelectorAll<HTMLElement>(selector));

export const textOf = (element: Element): string =>
    (element.textContent ?? '').replace(/\s+/g, ' ').trim();

const nameOf = (element: Element): string => element.getAttribute('aria-label') ?? textOf(element);

const isNamed = (element: Element, name: string | RegExp): boolean =>
    typeof name === 'string' ? nameOf(element) === name : name.test(nameOf(element));

export const query = (
    selector: string,
    name: string | RegExp,
    root?: ParentNode,
): HTMLElement | null => all(selector, root).find((element) => isNamed(element, name)) ?? null;

export const named = (selector: string, name: string | RegExp, root?: ParentNode): HTMLElement => {
    const found = query(selector, name, root);

    if (found === null) {
        throw new Error(
            `No ${selector} named ${String(name)}. Found: ${all(selector, root).map(nameOf).join(' | ')}`,
        );
    }

    return found;
};

export const button = (name: string | RegExp, root?: ParentNode): HTMLElement =>
    named('button', name, root);

export const field = (name: string): HTMLInputElement => {
    const found = document.body.querySelector<HTMLInputElement>(`[name="${name}"]`);

    if (found === null) {
        throw new Error(`No field ${name}`);
    }

    return found;
};

export const dialog = (): HTMLElement => {
    const found = document.body.querySelector<HTMLElement>('[role="dialog"]');

    if (found === null) {
        throw new Error('No dialog is open');
    }

    return found;
};

export const click = async (element: HTMLElement): Promise<void> => {
    element.click();
    await settle();
};

export const type = async (control: HTMLInputElement, value: string): Promise<void> => {
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
};

export const submitForm = async (): Promise<void> => {
    document.body
        .querySelector('form')
        ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
};
