import type { InjectionKey, Ref } from 'vue';

export { default as PopoverContent } from './PopoverContent.vue';
export { default as PopoverTitle } from './PopoverTitle.vue';
export { PopoverAnchor, PopoverClose, PopoverRoot as Popover, PopoverTrigger } from 'reka-ui';

/** Lets a `PopoverTitle` name its popup without the caller wiring ids. */
export const POPOVER_TITLE_ID: InjectionKey<Ref<string | undefined>> = Symbol('popover-title-id');
