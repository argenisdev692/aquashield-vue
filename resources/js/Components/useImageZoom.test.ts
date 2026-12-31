import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { MAX_ZOOM, MIN_ZOOM, useImageZoom } from './useImageZoom';

/* A 400 x 300 stage at the corner of the page: its centre is (200, 150). */
const setup = (natural = { naturalWidth: 800, naturalHeight: 600 }) => {
    const stage = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
    } as unknown as HTMLElement;
    const onSwipe = vi.fn<(step: -1 | 1) => void>();
    const zoom = useImageZoom(shallowRef(stage), shallowRef(natural as HTMLImageElement), {
        onSwipe,
    });

    return { ...zoom, onSwipe };
};

const pointer = (clientX: number, clientY: number, pointerId = 1, pointerType = 'mouse') =>
    ({ clientX, clientY, pointerId, pointerType, button: 0 }) as PointerEvent;

describe('useImageZoom', () => {
    it('stays between the fitted size and the maximum', () => {
        const zoom = setup();

        zoom.zoomOut();
        expect(zoom.scale.value).toBe(MIN_ZOOM);

        for (let press = 0; press < 10; press += 1) {
            zoom.zoomIn();
        }

        expect(zoom.scale.value).toBe(MAX_ZOOM);
    });

    it('lands exactly on the fitted size after zooming in and out', () => {
        const zoom = setup();

        zoom.zoomIn();
        zoom.zoomIn();
        zoom.zoomOut();
        zoom.zoomOut();

        expect(zoom.zoomed.value).toBe(false);
    });

    it('keeps the double-clicked spot under the pointer, and undoes on the next one', () => {
        const zoom = setup();

        zoom.gestures.dblclick(pointer(300, 150));
        expect(zoom.transform.value).toBe('translate3d(-150px, 0px, 0) scale(2.5)');

        zoom.gestures.dblclick(pointer(300, 150));
        expect(zoom.transform.value).toBe('translate3d(0px, 0px, 0) scale(1)');
    });

    it('zooms with the wheel and stops the page from scrolling', () => {
        const zoom = setup();
        const preventDefault = vi.fn<() => void>();

        zoom.gestures.wheel({
            clientX: 200,
            clientY: 150,
            deltaY: -200,
            deltaMode: 0,
            ctrlKey: false,
            preventDefault,
        } as unknown as WheelEvent);

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(zoom.scale.value).toBeGreaterThan(1);
    });

    it('drags a zoomed picture no further than its edge', () => {
        const zoom = setup();
        zoom.zoomIn();

        zoom.gestures.pointerdown(pointer(200, 150));
        zoom.gestures.pointermove(pointer(900, 150));
        zoom.gestures.pointerup(pointer(900, 150));

        expect(zoom.transform.value).toBe('translate3d(100px, 0px, 0) scale(1.5)');
    });

    it('does not slide a narrow picture sideways into the empty stage', () => {
        const zoom = setup({ naturalWidth: 100, naturalHeight: 300 });
        zoom.zoomIn();

        zoom.handleKey('ArrowLeft');

        expect(zoom.transform.value).toBe('translate3d(0px, 0px, 0) scale(1.5)');
    });

    it('centres the tapped spot, so panning needs no drag', () => {
        const zoom = setup();
        zoom.zoomIn();

        zoom.gestures.pointerdown(pointer(260, 150));
        zoom.gestures.pointerup(pointer(260, 150));

        expect(zoom.transform.value).toBe('translate3d(-60px, 0px, 0) scale(1.5)');
    });

    it('zooms with two fingers', () => {
        const zoom = setup();

        zoom.gestures.pointerdown(pointer(150, 150, 1, 'touch'));
        zoom.gestures.pointerdown(pointer(250, 150, 2, 'touch'));
        zoom.gestures.pointermove(pointer(350, 150, 2, 'touch'));
        zoom.gestures.pointerup(pointer(350, 150, 2, 'touch'));
        zoom.gestures.pointerup(pointer(150, 150, 1, 'touch'));

        expect(zoom.scale.value).toBe(2);
        expect(zoom.onSwipe).not.toHaveBeenCalled();
    });

    it('reports a swipe of a finger on a fitted picture, never of a mouse', () => {
        const zoom = setup();

        zoom.gestures.pointerdown(pointer(300, 150, 1, 'touch'));
        zoom.gestures.pointerup(pointer(100, 160, 1, 'touch'));
        zoom.gestures.pointerdown(pointer(300, 150));
        zoom.gestures.pointerup(pointer(100, 160));

        expect(zoom.onSwipe.mock.calls).toEqual([[1]]);
    });

    it('leaves the arrows to the viewer until the picture is zoomed', () => {
        const zoom = setup();

        expect(zoom.handleKey('ArrowRight')).toBe(false);
        expect(zoom.handleKey('+')).toBe(true);
        expect(zoom.handleKey('ArrowRight')).toBe(true);
        expect(zoom.handleKey('0')).toBe(true);
        expect(zoom.zoomed.value).toBe(false);
    });
});
