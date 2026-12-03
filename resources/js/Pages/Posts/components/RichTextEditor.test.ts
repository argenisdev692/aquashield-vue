// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PostContent from './PostContent.vue';
import RichTextEditor from './RichTextEditor.vue';

/* jsdom has no layout; ProseMirror asks for it to scroll the caret into view. */
const noRects = (): DOMRectList => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
Element.prototype.getClientRects = noRects;
Object.assign(Text.prototype, { getClientRects: noRects });

enableAutoUnmount(afterEach);
beforeEach(() => {
    document.body.innerHTML = '';
});

/* Tiptap's Vue adapter publishes editor state after two animation frames. */
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
    );
    await flushPromises();
};

const render = async (props: Record<string, unknown> = {}) => {
    const wrapper = mount(RichTextEditor, {
        attachTo: document.body,
        props: { modelValue: '<p>Existing body</p>', ...props },
    });
    await settle();

    return wrapper;
};

const textbox = (): HTMLElement => document.body.querySelector('[role="textbox"]')!;

const press = async (label: string): Promise<void> => {
    document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
    await settle();
};

const applyLink = async (href: string): Promise<void> => {
    await press('Add or edit link');
    const input = document.body.querySelector<HTMLInputElement>('input[autocomplete="url"]')!;
    input.value = href;
    input.dispatchEvent(new Event('input'));
    input.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
};

describe('RichTextEditor', () => {
    it('hydrates existing HTML without marking the form dirty', async () => {
        const wrapper = await render({ name: 'content', required: true });

        expect(textbox().textContent).toContain('Existing body');
        expect(textbox().getAttribute('name')).toBe('content');
        expect(textbox().getAttribute('aria-required')).toBe('true');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('emits allowlisted HTML when a formatting command changes the document', async () => {
        const wrapper = await render();

        await press('Heading 2');

        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([
            expect.stringContaining('<h2>Existing body</h2>'),
        ]);
    });

    it('replaces the document when the value is set from outside', async () => {
        const wrapper = await render();

        await wrapper.setProps({ modelValue: '<p>Drafted by AI</p>' });
        await settle();

        expect(textbox().textContent).toContain('Drafted by AI');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it.each(['javascript:alert(1)', '//evil.example', '/\\evil.example', 'java\tscript:alert(1)'])(
        'rejects an unsafe link target: %s',
        async (href) => {
            const wrapper = await render();

            await applyLink(href);

            expect(document.body.querySelector('[role="alert"]')?.textContent).toContain(
                'Use an http',
            );
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        },
    );

    it.each(['https://example.com', 'mailto:team@example.com', '/guide'])(
        'accepts a safe link target: %s',
        async (href) => {
            await render();

            await applyLink(href);

            expect(document.body.querySelector('[role="alert"]')).toBeNull();
        },
    );

    it('renders a read-only article as a document, not a form control', async () => {
        await render({ modelValue: '<h2>Published heading</h2>', readOnly: true });

        expect(document.body.querySelector('[role="toolbar"]')).toBeNull();
        expect(document.body.querySelector('[role="textbox"]')).toBeNull();
        const article = document.body.querySelector('[role="document"]')!;
        expect(article.getAttribute('contenteditable')).toBe('false');
        expect(article.textContent).toContain('Published heading');
    });

    it('takes its accessible name from the visible label when one is provided', async () => {
        await render({ labelledBy: 'content-label' });

        expect(textbox().getAttribute('aria-labelledby')).toBe('content-label');
        expect(textbox().hasAttribute('aria-label')).toBe(false);
    });
});

describe('PostContent', () => {
    it('renders the stored markup as article structure', () => {
        const wrapper = mount(PostContent, { props: { html: '<h2>Title</h2><p>Body</p>' } });

        expect(wrapper.find('h2').text()).toBe('Title');
        expect(wrapper.find('p').text()).toBe('Body');
    });
});
