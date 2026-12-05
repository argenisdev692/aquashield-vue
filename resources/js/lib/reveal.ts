/**
 * `v-reveal` — a one-shot entrance when the element scrolls into view. The
 * value is its stagger step. The motion itself is CSS (`.aq-reveal`).
 *
 * Without `IntersectionObserver` the element is left alone, so content can never
 * stay hidden.
 */
import type { Directive } from 'vue';

const observers = new WeakMap<Element, IntersectionObserver>();

export const vReveal: Directive<HTMLElement, number | undefined> = {
    mounted(element, binding) {
        if (typeof IntersectionObserver === 'undefined') {
            return;
        }

        element.style.setProperty('--aq-step', String(binding.value ?? 0));
        element.classList.add('aq-reveal');

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    element.classList.add('is-revealed');
                    observer.disconnect();
                }
            },
            { rootMargin: '-60px' },
        );

        observer.observe(element);
        observers.set(element, observer);
    },
    beforeUnmount(element) {
        observers.get(element)?.disconnect();
    },
};
