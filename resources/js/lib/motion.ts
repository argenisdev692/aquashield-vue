/**
 * Shared motion vocabulary for the Welcome screen (`motion-v` variants).
 *
 * Frontend invariant: variants and transitions come from here, never inline.
 * The entrance stagger, the rise, the word reveal, the scroll reveal and the
 * product-frame settle all read from this module so a motion change is one edit.
 *
 * Every variant is `prefers-reduced-motion` aware: the OS setting collapses the
 * stagger, the rise and the word blur instead of animating.
 */
import { computed, type ComputedRef } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import type { VariantType } from 'motion-v';

export const MOTION_DURATION = 0.45;
export const MOTION_EASE = 'circOut';

// A type alias, not an interface: motion-v needs the implicit index signature.
export type MotionVariants = {
    hidden: VariantType;
    show: VariantType;
};

const useVariants = (build: (reduce: boolean) => MotionVariants): ComputedRef<MotionVariants> => {
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

    return computed(() => build(reduceMotion.value));
};

/** Hero / mockup container: one entrance stagger across children. */
export const useEntrance = (): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: {},
        show: {
            transition: {
                delayChildren: reduce ? 0 : 0.08,
                staggerChildren: reduce ? 0 : 0.09,
            },
        },
    }));

/** Fade + rise — the workhorse entrance for single blocks. */
export const useRise = (): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: { opacity: 0, y: reduce ? 0 : 22 },
        show: { opacity: 1, y: 0, transition: { duration: MOTION_DURATION, ease: MOTION_EASE } },
    }));

/** Headline line: carries the per-line token stagger. */
export const useLineReveal = (): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: {},
        show: { transition: { staggerChildren: reduce ? 0 : 0.05 } },
    }));

/** Word-level kinetic reveal: lift + blur burn-off, one-shot on load. */
export const useWord = (): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: {
            opacity: 0,
            y: reduce ? 0 : '0.55em',
            filter: reduce ? 'blur(0px)' : 'blur(6px)',
        },
        show: {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            transition: { duration: 0.5, ease: MOTION_EASE },
        },
    }));

/** Generic in-view reveal (Why bar, paths heading). */
export const useReveal = (index = 0): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: { opacity: 0, y: reduce ? 0 : 24 },
        show: {
            opacity: 1,
            y: 0,
            transition: {
                duration: MOTION_DURATION,
                ease: MOTION_EASE,
                delay: reduce ? 0 : index * 0.08,
            },
        },
    }));

/** Product-frame settle: the mockup plate materialises (translateY + 1.5% scale). */
export const useSettle = (): ComputedRef<MotionVariants> =>
    useVariants((reduce) => ({
        hidden: reduce ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.985 },
        show: reduce
            ? { opacity: 1 }
            : { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: MOTION_EASE } },
    }));
