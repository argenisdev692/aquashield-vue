/**
 * `v-autofocus` — focus on mount. The native `autofocus` attribute only applies
 * to the initial page load, not to a step or dialog rendered later.
 */
import type { Directive } from 'vue';

export const vAutofocus: Directive<HTMLElement, boolean | undefined> = {
    mounted(element, binding) {
        if (binding.value) {
            element.focus();
        }
    },
};
