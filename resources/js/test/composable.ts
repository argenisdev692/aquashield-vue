/**
 * Run a composable inside a real component instance, so lifecycle hooks and
 * scope disposal behave as they do in the app.
 */
import { mount } from '@vue/test-utils';
import { defineComponent, h, type Plugin } from 'vue';

export function renderComposable<T>(
    composable: () => T,
    plugins: Plugin[] = [],
): { result: T; unmount: () => void } {
    let result: T | undefined;

    const wrapper = mount(
        defineComponent({
            setup() {
                result = composable();

                return () => h('div');
            },
        }),
        { global: { plugins } },
    );

    return { result: result as T, unmount: () => wrapper.unmount() };
}
