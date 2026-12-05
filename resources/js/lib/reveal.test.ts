// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { vReveal } from './reveal';

const Host = defineComponent({
    directives: { reveal: vReveal },
    template: '<div v-reveal="2">content</div>',
});
const HostRender = defineComponent({
    directives: { reveal: vReveal },
    data: () => ({ step: 2 }),
    template: '<div v-reveal="step">content</div>',
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('v-reveal', () => {
    it('reveals once the element is in view and stops observing', () => {
        let notify: IntersectionObserverCallback = () => undefined;
        const disconnect = vi.fn<() => void>();
        vi.stubGlobal(
            'IntersectionObserver',
            class {
                constructor(callback: IntersectionObserverCallback) {
                    notify = callback;
                }
                observe = vi.fn<(element: Element) => void>();
                disconnect = disconnect;
            },
        );

        const wrapper = mount(HostRender);
        expect(wrapper.classes()).toContain('aq-reveal');
        expect(wrapper.classes()).not.toContain('is-revealed');

        notify([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);

        expect(wrapper.classes()).toContain('is-revealed');
        expect(disconnect).toHaveBeenCalled();
    });

    it('never hides content when the observer is unavailable', () => {
        vi.stubGlobal('IntersectionObserver', undefined);

        expect(mount(Host).classes()).not.toContain('aq-reveal');
    });
});
