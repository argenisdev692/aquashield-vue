// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';
import FormDialog from './FormDialog.vue';
import TextField from './TextField.vue';

enableAutoUnmount(afterEach);

const MESSAGE = 'Enter a name';

/** A dialog with one field, driven the way the app's dialogs are. */
const mountDialog = async (props: {
    errors?: Record<string, string>;
    failure?: string | null;
    submitAttempts?: number;
}) => {
    const attempts = shallowRef(props.submitAttempts ?? 0);
    const errors = shallowRef(props.errors ?? {});

    mount(
        defineComponent({
            setup: () => () =>
                h(
                    FormDialog,
                    {
                        open: true,
                        title: 'Add a thing',
                        errors: errors.value,
                        failure: props.failure ?? null,
                        submitAttempts: attempts.value,
                    },
                    () =>
                        h(TextField, {
                            label: 'Name',
                            name: 'name',
                            modelValue: '',
                            error: errors.value.name,
                        }),
                ),
        }),
        { attachTo: document.body },
    );
    await flushPromises();

    return { attempts, errors };
};

const occurrences = (text: string): number => document.body.textContent?.split(text).length ?? 0;

describe('FormDialog validation messages', () => {
    it('prints a field error once and renders no summary', async () => {
        await mountDialog({ errors: { name: MESSAGE }, submitAttempts: 1 });

        expect(occurrences(MESSAGE) - 1).toBe(1);
        expect(document.body.textContent).not.toContain('Please fix the following');
    });

    it('moves focus to the first invalid field after a failed submit', async () => {
        const { attempts } = await mountDialog({ errors: { name: MESSAGE } });

        attempts.value += 1;
        await flushPromises();

        expect(document.activeElement?.getAttribute('name')).toBe('name');
    });

    it('still shows a failure that no field owns', async () => {
        await mountDialog({ failure: 'The visit is already cancelled.' });

        expect(document.body.textContent).toContain('The visit is already cancelled.');
    });
});
