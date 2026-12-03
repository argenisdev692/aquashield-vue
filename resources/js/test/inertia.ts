/** A plain-anchor stand-in for Inertia's `Link` in component tests. */
import { defineComponent, h } from 'vue';

export const LinkStub = defineComponent({
    inheritAttrs: false,
    props: { href: { type: String, required: true } },
    setup:
        (props, { attrs, slots }) =>
        () =>
            h('a', { ...attrs, href: props.href }, slots.default?.()),
});
