/**
 * Zoom and pan of one picture inside a fixed stage, on Pointer Events: wheel,
 * double click, pinch, drag, swipe and keys. The picture is drawn with
 * `object-contain` and scaled from its centre, so every point here is measured
 * from the centre of the stage. The stage needs `touch-action: none`.
 */
import { computed, shallowRef, type Ref } from 'vue';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;

const BUTTON_STEP = 1.5;
const DOUBLE_CLICK_ZOOM = 2.5;
const PAN_STEP = 80;
const SWIPE_DISTANCE = 60;
/** A press that moved less than this is a tap, not a drag. */
const TAP_SLOP = 6;

interface Point {
    x: number;
    y: number;
}

interface View extends Point {
    scale: number;
}

const FITTED: View = { scale: MIN_ZOOM, x: 0, y: 0 };

const clamp = (value: number, limit: number): number => Math.min(limit, Math.max(-limit, value));

const distance = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y);

const middle = (one: Point, other: Point): Point => ({
    x: (one.x + other.x) / 2,
    y: (one.y + other.y) / 2,
});

export function useImageZoom(
    stage: Readonly<Ref<HTMLElement | null | undefined>>,
    image: Readonly<Ref<HTMLImageElement | null | undefined>>,
    { onSwipe }: { onSwipe?: (step: -1 | 1) => void } = {},
) {
    const view = shallowRef<View>(FITTED);
    const dragging = shallowRef(false);
    const pointers = new Map<number, Point>();
    let start: Point = { x: 0, y: 0 };
    let travelled = 0;
    let pinched = false;

    const scale = computed(() => view.value.scale);
    const zoomed = computed(() => view.value.scale > MIN_ZOOM);
    const transform = computed(
        () => `translate3d(${view.value.x}px, ${view.value.y}px, 0) scale(${view.value.scale})`,
    );

    const fromCentre = (event: { clientX: number; clientY: number }): Point => {
        const box = stage.value?.getBoundingClientRect();

        return box === undefined
            ? { x: 0, y: 0 }
            : {
                  x: event.clientX - box.left - box.width / 2,
                  y: event.clientY - box.top - box.height / 2,
              };
    };

    /** How far the picture may move before its edge leaves the edge of the stage. */
    const limits = (next: number): Point => {
        const box = stage.value?.getBoundingClientRect();

        if (box === undefined) {
            return { x: 0, y: 0 };
        }

        const { naturalWidth = 0, naturalHeight = 0 } = image.value ?? {};
        const known = naturalWidth > 0 && naturalHeight > 0;
        const fit = known ? Math.min(box.width / naturalWidth, box.height / naturalHeight) : 0;
        const width = known ? naturalWidth * fit : box.width;
        const height = known ? naturalHeight * fit : box.height;

        return {
            x: Math.max(0, (width * next - box.width) / 2),
            y: Math.max(0, (height * next - box.height) / 2),
        };
    };

    const apply = (next: number, x: number, y: number): void => {
        // Rounded, so zooming in and back out lands exactly on the fitted size.
        const bounded = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 1000) / 1000));
        const limit = limits(bounded);
        view.value = { scale: bounded, x: clamp(x, limit.x), y: clamp(y, limit.y) };
    };

    /** Zooms so that the part of the picture under `point` stays there. */
    const zoomAt = (next: number, point: Point = { x: 0, y: 0 }): void => {
        const { scale: current, x, y } = view.value;
        const ratio = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)) / current;
        apply(next, point.x - (point.x - x) * ratio, point.y - (point.y - y) * ratio);
    };

    const panBy = (x: number, y: number): void => {
        apply(view.value.scale, view.value.x + x, view.value.y + y);
    };

    const zoomIn = (): void => zoomAt(view.value.scale * BUTTON_STEP);
    const zoomOut = (): void => zoomAt(view.value.scale / BUTTON_STEP);

    const reset = (): void => {
        pointers.clear();
        dragging.value = false;
        view.value = FITTED;
    };

    /** `+`, `-`, `0` and, while zoomed, the arrows. Returns whether the key was used. */
    const handleKey = (key: string): boolean => {
        if (key === '+' || key === '=') {
            zoomIn();
        } else if (key === '-') {
            zoomOut();
        } else if (key === '0') {
            view.value = FITTED;
        } else if (zoomed.value && key === 'ArrowLeft') {
            panBy(PAN_STEP, 0);
        } else if (zoomed.value && key === 'ArrowRight') {
            panBy(-PAN_STEP, 0);
        } else if (zoomed.value && key === 'ArrowUp') {
            panBy(0, PAN_STEP);
        } else if (zoomed.value && key === 'ArrowDown') {
            panBy(0, -PAN_STEP);
        } else {
            return false;
        }

        return true;
    };

    const release = (event: PointerEvent): boolean => {
        const held = pointers.delete(event.pointerId);
        dragging.value = pointers.size > 0;

        return held;
    };

    /** Bound to the stage with `v-on`. */
    const gestures = {
        pointerdown: (event: PointerEvent): void => {
            if (event.button !== 0) {
                return;
            }

            stage.value?.setPointerCapture?.(event.pointerId);
            const point = fromCentre(event);
            pointers.set(event.pointerId, point);
            dragging.value = true;

            if (pointers.size === 1) {
                start = point;
                travelled = 0;
                pinched = false;
            } else {
                pinched = true;
            }
        },
        pointermove: (event: PointerEvent): void => {
            const previous = pointers.get(event.pointerId);

            if (previous === undefined) {
                return;
            }

            const point = fromCentre(event);
            const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
            pointers.set(event.pointerId, point);
            travelled = Math.max(travelled, distance(start, point));

            if (other === undefined) {
                panBy(point.x - previous.x, point.y - previous.y);

                return;
            }

            const before = distance(previous, other);
            const from = middle(previous, other);
            const to = middle(point, other);

            if (before > 0) {
                zoomAt((view.value.scale * distance(point, other)) / before, from);
                panBy(to.x - from.x, to.y - from.y);
            }
        },
        pointerup: (event: PointerEvent): void => {
            if (!release(event) || pointers.size > 0 || pinched) {
                return;
            }

            const end = fromCentre(event);
            const x = end.x - start.x;
            const y = end.y - start.y;

            if (zoomed.value) {
                // A tap brings that spot to the centre: panning without dragging.
                if (travelled < TAP_SLOP) {
                    panBy(-end.x, -end.y);
                }
            } else if (
                event.pointerType !== 'mouse' &&
                Math.abs(x) > SWIPE_DISTANCE &&
                Math.abs(x) > Math.abs(y)
            ) {
                onSwipe?.(x < 0 ? 1 : -1);
            }
        },
        pointercancel: (event: PointerEvent): void => {
            release(event);
        },
        wheel: (event: WheelEvent): void => {
            event.preventDefault();
            // Lines in some browsers; a trackpad pinch arrives as small ctrl+wheel steps.
            const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
            const speed = event.ctrlKey ? 0.01 : 0.002;
            zoomAt(view.value.scale * Math.exp(-pixels * speed), fromCentre(event));
        },
        dblclick: (event: MouseEvent): void => {
            if (zoomed.value) {
                view.value = FITTED;
            } else {
                zoomAt(DOUBLE_CLICK_ZOOM, fromCentre(event));
            }
        },
    };

    return { scale, zoomed, transform, dragging, zoomIn, zoomOut, reset, handleKey, gestures };
}
