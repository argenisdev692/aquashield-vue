<script setup lang="ts">
/**
 * Signature capture pad. The value is a PNG data URL, emitted when the pen
 * lifts. The canvas is sized with the device pixel ratio and strokes survive a
 * resize. Freehand input is path-dependent, so it is pointer-only by nature
 * (WCAG 2.1.1 exception).
 */
import { onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue';
import { Eraser, PenLine } from '@lucide/vue';
import SignaturePad from 'signature_pad';
import { Button } from '@/Components/ui/button';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
}>();

const model = defineModel<string | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const id = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const canvas = useTemplateRef('canvas');

// Third-party instance: kept outside reactivity on purpose.
let pad: SignaturePad | null = null;
let observer: ResizeObserver | null = null;
/** The last value this field emitted, so a parent echo is not a redraw. */
let emitted: string | null = null;

const publish = (value: string | null): void => {
    emitted = value;
    model.value = value;
};

const onStrokeEnd = (): void => {
    publish(pad === null || pad.isEmpty() ? null : pad.toDataURL('image/png'));
};

const applyDisabled = (): void => {
    if (disabled) {
        pad?.off();
    } else {
        pad?.on();
    }
};

onMounted(() => {
    const element = canvas.value;

    if (element === null) {
        return;
    }

    const ratio = Math.max(window.devicePixelRatio || 1, 1);

    const resize = (): boolean => {
        const box = element.getBoundingClientRect();
        const width = Math.max(Math.round(box.width * ratio), 1);
        const height = Math.max(Math.round(box.height * ratio), 1);

        if (width === element.width && height === element.height) {
            return false;
        }

        // Assigning width or height resets the context.
        element.width = width;
        element.height = height;
        element.getContext('2d')?.scale(ratio, ratio);

        return true;
    };

    resize();
    pad = new SignaturePad(element, {
        backgroundColor: 'rgba(255, 255, 255, 0)',
        // The ink token resolved from the canvas, so the pen follows the theme.
        penColor: getComputedStyle(element).color,
    });
    pad.addEventListener('endStroke', onStrokeEnd);
    applyDisabled();

    if (model.value !== null) {
        void pad.fromDataURL(model.value);
    }

    observer = new ResizeObserver(() => {
        const strokes = pad?.toData() ?? [];

        if (resize() && strokes.length > 0) {
            pad?.fromData(strokes);
        }
    });
    observer.observe(element);
});

onBeforeUnmount(() => {
    observer?.disconnect();
    pad?.removeEventListener('endStroke', onStrokeEnd);
    pad?.off();
    pad = null;
});

watch(() => disabled, applyDisabled);

watch(model, (value) => {
    if (value === emitted) {
        return;
    }

    if (value === null) {
        pad?.clear();
    } else {
        void pad?.fromDataURL(value);
    }
});

const clear = (): void => {
    pad?.clear();
    publish(null);
    canvas.value?.focus();
};
</script>

<template>
    <FieldShell
        :id="id"
        v-slot="{ describedBy }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <div class="flex flex-col gap-2">
            <canvas
                :id="id"
                ref="canvas"
                role="img"
                :aria-label="`${label} drawing area`"
                :aria-describedby="describedBy"
                tabindex="0"
                class="border-aq-shell-line bg-surface-0 text-surface-900 h-48 w-full cursor-crosshair touch-none rounded-lg border"
                @blur="emit('blur')"
            />
            <div class="flex items-center gap-2">
                <Button size="sm" variant="outline" :disabled="disabled" @click="clear">
                    <Eraser class="mr-2 size-4" aria-hidden="true" />
                    Clear
                </Button>
                <Button
                    v-if="model !== null"
                    size="sm"
                    variant="outline"
                    :disabled="disabled"
                    @click="clear"
                >
                    <PenLine class="mr-2 size-4" aria-hidden="true" />
                    Redraw
                </Button>
            </div>
        </div>
    </FieldShell>
</template>
