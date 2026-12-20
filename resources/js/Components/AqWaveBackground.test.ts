// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AqWaveBackground from './AqWaveBackground.vue';

const css = readFileSync('resources/css/globals.css', 'utf8').replace(/\r\n/g, '\n');

describe('AqWaveBackground', () => {
    it('is decoration that drifts in once', () => {
        const wave = mount(AqWaveBackground).get('svg');

        expect(wave.attributes('aria-hidden')).toBe('true');
        expect(wave.findAll('path').every((path) => path.classes('aq-wave-drift'))).toBe(true);
    });

    /*
     * WCAG 2.2.2: motion that starts by itself and runs past five seconds needs a
     * pause control. This one has none, so it must stay short and never loop.
     */
    it('stops before five seconds and only moves when motion is welcome', () => {
        const rule =
            /@media \(prefers-reduced-motion: no-preference\) \{\s*\.aq-wave-drift \{\s*animation: ([^;]+);/.exec(
                css,
            )?.[1] ?? '';
        const seconds = Number(/([\d.]+)s\b/.exec(rule)?.[1]);

        expect(rule).toContain('aq-wave-drift');
        expect(rule).not.toContain('infinite');
        expect(seconds).toBeGreaterThan(0);
        expect(seconds).toBeLessThan(5);
    });
});
