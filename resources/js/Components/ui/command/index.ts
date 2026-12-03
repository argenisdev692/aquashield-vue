import type { InjectionKey, Ref } from 'vue';

export { default as Command } from './Command.vue';
export { default as CommandGroup } from './CommandGroup.vue';
export { default as CommandInput } from './CommandInput.vue';
export { default as CommandItem } from './CommandItem.vue';
export { default as CommandList } from './CommandList.vue';

export const COMMAND_SEARCH: InjectionKey<Ref<string>> = Symbol('command-search');
