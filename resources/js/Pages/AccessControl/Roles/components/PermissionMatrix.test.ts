// @vitest-environment jsdom
import '@/test/observers';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PermissionMatrix from './PermissionMatrix.vue';

const permissions: Modules.AccessControl.Data.PermissionOptionData[] = [
    { name: 'APPROVE_CLAIM', group: 'CLAIM', is_system: true },
    { name: 'REJECT_CLAIM', group: 'CLAIM', is_system: true },
    { name: 'CREATE_ROLE', group: 'ROLE', is_system: true },
];

const run = async (selected: string[], filter: string, label: string) => {
    const wrapper = mount(PermissionMatrix, { props: { permissions, modelValue: selected } });

    await wrapper.get('input[aria-label="Filter permissions"]').setValue(filter);
    await wrapper
        .findAll('button')
        .find((button) => button.text() === label)!
        .trigger('click');

    return wrapper.emitted('update:modelValue')?.[0]?.[0];
};

describe('PermissionMatrix selection scope', () => {
    it('adds only the permissions still visible under the search', async () => {
        expect(await run(['CREATE_ROLE'], 'APPROVE', 'Select all shown (1)')).toEqual([
            'APPROVE_CLAIM',
            'CREATE_ROLE',
        ]);
    });

    it('clears every selected permission', async () => {
        expect(await run(['APPROVE_CLAIM', 'CREATE_ROLE'], '', 'Clear all')).toEqual([]);
    });

    it('clears only the permissions shown when a filter is active', async () => {
        expect(await run(['APPROVE_CLAIM', 'CREATE_ROLE'], 'APPROVE', 'Clear shown (1)')).toEqual([
            'CREATE_ROLE',
        ]);
    });
});
