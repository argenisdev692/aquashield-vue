import { describe, expect, it } from 'vitest';
import { formatPageTitle } from './page-title';

describe('formatPageTitle', () => {
    it('adds the app name once', () => {
        expect(formatPageTitle('Leads')).toBe('Leads · AquaShield');
        expect(formatPageTitle('AquaShield Operations')).toBe('AquaShield Operations');
        expect(formatPageTitle('')).toBe('AquaShield Operations');
    });
});
