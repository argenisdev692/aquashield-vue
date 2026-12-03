<script setup lang="ts">
/** Tiptap editor limited to what the server sanitizer keeps. */
import { computed, shallowRef, useId, watch, type Component } from 'vue';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import {
    Bold,
    Heading2,
    Heading3,
    Italic,
    Link2,
    List,
    ListOrdered,
    Pilcrow,
    Redo2,
    RemoveFormatting,
    TextQuote,
    Undo2,
    Unlink,
} from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/Components/ui/popover';
import { getCspNonce } from '@/lib/csp';
import { cn } from '@/lib/utils';

const {
    modelValue,
    readOnly = false,
    disabled = false,
    id = undefined,
    name = undefined,
    required = false,
    ariaLabel = 'Post content',
    labelledBy = undefined,
    describedBy = undefined,
    invalid = false,
    placeholder = 'Start writing your post…',
} = defineProps<{
    modelValue: string;
    readOnly?: boolean;
    disabled?: boolean;
    id?: string;
    name?: string;
    required?: boolean;
    ariaLabel?: string;
    /** Id of the visible label: a `<label for>` cannot bind to a contenteditable. */
    labelledBy?: string;
    describedBy?: string;
    invalid?: boolean;
    placeholder?: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string]; blur: [] }>();

const uid = useId();
const editable = computed(() => !readOnly && !disabled);

/* A textbox only while editable; a read-only article is a document. */
const attributes = computed<Record<string, string>>(() => ({
    id: id ?? `post-content-${uid}`,
    ...(name ? { name } : {}),
    ...(editable.value
        ? {
              role: 'textbox',
              'aria-multiline': 'true',
              'aria-required': String(required),
              'aria-invalid': String(invalid),
          }
        : { role: 'document' }),
    ...(labelledBy ? { 'aria-labelledby': labelledBy } : { 'aria-label': ariaLabel }),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
}));

/* The HTML this editor last reported, so its own echo never resets the caret. */
let reported = modelValue;
const text = shallowRef('');

const editor = useEditor({
    editable: editable.value,
    content: modelValue,
    injectNonce: getCspNonce(),
    extensions: [
        StarterKit.configure({
            heading: { levels: [2, 3] },
            code: false,
            codeBlock: false,
            horizontalRule: false,
            strike: false,
            underline: false,
            link: { openOnClick: false, protocols: [] },
        }),
    ],
    editorProps: { attributes: attributes.value },
    onCreate: ({ editor: created }) => {
        text.value = created.getText().trim();
    },
    onUpdate: ({ editor: current }) => {
        text.value = current.getText().trim();

        if (editable.value) {
            reported = text.value === '' ? '' : current.getHTML();
            emit('update:modelValue', reported);
        }
    },
    onBlur: () => emit('blur'),
});

watch(attributes, (next) => editor.value?.setOptions({ editorProps: { attributes: next } }));
watch(editable, (next) => editor.value?.setEditable(next, false));

/* A value set from outside (an applied AI draft) replaces the document. */
watch(
    () => modelValue,
    (next) => {
        if (next !== reported && editor.value) {
            reported = next;
            editor.value.commands.setContent(next, { emitUpdate: false });
            text.value = editor.value.getText().trim();
        }
    },
);

const words = computed(() => (text.value === '' ? 0 : text.value.split(/\s+/).length));

const chain = () => editor.value!.chain().focus();
const active = (type: string, options?: Record<string, number>): boolean =>
    editor.value?.isActive(type, options) ?? false;

interface Tool {
    label: string;
    icon: Component;
    run: () => void;
    pressed?: boolean;
    unavailable?: boolean;
}

const history = computed<Tool[]>(() => [
    {
        label: 'Undo',
        icon: Undo2,
        run: () => chain().undo().run(),
        unavailable: !editor.value?.can().undo(),
    },
    {
        label: 'Redo',
        icon: Redo2,
        run: () => chain().redo().run(),
        unavailable: !editor.value?.can().redo(),
    },
]);
const blocks = computed<Tool[]>(() => [
    {
        label: 'Paragraph',
        icon: Pilcrow,
        run: () => chain().setParagraph().run(),
        pressed: active('paragraph'),
    },
    {
        label: 'Heading 2',
        icon: Heading2,
        run: () => chain().toggleHeading({ level: 2 }).run(),
        pressed: active('heading', { level: 2 }),
    },
    {
        label: 'Heading 3',
        icon: Heading3,
        run: () => chain().toggleHeading({ level: 3 }).run(),
        pressed: active('heading', { level: 3 }),
    },
]);
const marks = computed<Tool[]>(() => [
    { label: 'Bold', icon: Bold, run: () => chain().toggleBold().run(), pressed: active('bold') },
    {
        label: 'Italic',
        icon: Italic,
        run: () => chain().toggleItalic().run(),
        pressed: active('italic'),
    },
]);
const lists = computed<Tool[]>(() => [
    {
        label: 'Bullet list',
        icon: List,
        run: () => chain().toggleBulletList().run(),
        pressed: active('bulletList'),
    },
    {
        label: 'Numbered list',
        icon: ListOrdered,
        run: () => chain().toggleOrderedList().run(),
        pressed: active('orderedList'),
    },
    {
        label: 'Blockquote',
        icon: TextQuote,
        run: () => chain().toggleBlockquote().run(),
        pressed: active('blockquote'),
    },
    {
        label: 'Clear formatting',
        icon: RemoveFormatting,
        run: () => chain().unsetAllMarks().clearNodes().run(),
    },
]);

const linkOpen = shallowRef(false);
const href = shallowRef('');
const linkError = shallowRef<string | null>(null);

const isSafeLink = (value: string): boolean => {
    if (
        value === '' ||
        value.startsWith('//') ||
        value.includes('\\') ||
        [...value].some((character) => character.charCodeAt(0) <= 32)
    ) {
        return false;
    }

    try {
        const url = new URL(value, window.location.origin);

        return ['http:', 'https:', 'mailto:'].includes(url.protocol);
    } catch {
        return false;
    }
};

const setLinkOpen = (open: boolean): void => {
    if (open) {
        const current: unknown = editor.value?.getAttributes('link').href;
        href.value = typeof current === 'string' ? current : '';
        linkError.value = null;
    }

    linkOpen.value = open;
};

const applyLink = (): void => {
    const next = href.value.trim();

    if (!isSafeLink(next)) {
        linkError.value = 'Use an http, https, mailto or relative link.';

        return;
    }

    chain().extendMarkRange('link').setLink({ href: next }).run();
    linkOpen.value = false;
};

const removeLink = (): void => {
    chain().unsetLink().run();
    linkOpen.value = false;
};

const PRESSED = 'bg-aq-accent/10 text-aq-accent-text';
</script>

<template>
    <div
        class="post-editor__surface min-w-0 overflow-hidden rounded-xl border"
        :class="invalid && 'border-aq-danger'"
        :data-invalid="invalid"
    >
        <div
            v-if="!readOnly && editor"
            role="toolbar"
            aria-label="Text formatting"
            class="border-aq-shell-line bg-surface-0/95 dark:bg-surface-900/95 sticky top-16 z-20 flex items-center gap-1 overflow-x-auto border-b px-2 py-2 backdrop-blur"
        >
            <template v-for="(group, index) in [history, blocks, marks, lists]" :key="index">
                <span
                    v-if="index > 0"
                    class="bg-aq-shell-line mx-1 h-5 w-px shrink-0"
                    aria-hidden="true"
                />
                <div class="flex shrink-0 items-center gap-0.5">
                    <Button
                        v-for="tool in group"
                        :key="tool.label"
                        variant="ghost"
                        size="icon-sm"
                        :aria-label="tool.label"
                        :title="tool.label"
                        :aria-pressed="tool.pressed"
                        :disabled="disabled || tool.unavailable"
                        :class="tool.pressed && PRESSED"
                        @click="tool.run"
                    >
                        <component :is="tool.icon" aria-hidden="true" />
                    </Button>
                    <!-- The link control sits with the other inline marks. -->
                    <Popover v-if="index === 2" :open="linkOpen" @update:open="setLinkOpen">
                        <PopoverTrigger as-child>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Add or edit link"
                                :aria-pressed="active('link')"
                                :disabled="disabled"
                                :class="active('link') && PRESSED"
                            >
                                <Link2 aria-hidden="true" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" class="w-80">
                            <PopoverTitle>
                                {{ active('link') ? 'Edit link' : 'Add link' }}
                            </PopoverTitle>
                            <p class="text-surface-500 dark:text-surface-300 text-xs">
                                Select text in the editor, then add its destination.
                            </p>
                            <form class="flex flex-col gap-3" @submit.prevent.stop="applyLink">
                                <label :for="`${uid}-link`" class="text-xs font-medium">URL</label>
                                <Input
                                    :id="`${uid}-link`"
                                    v-model="href"
                                    placeholder="https://example.com"
                                    autocomplete="url"
                                    :aria-invalid="linkError ? true : undefined"
                                    :aria-describedby="linkError ? `${uid}-link-error` : undefined"
                                    @input="linkError = null"
                                />
                                <p
                                    v-if="linkError"
                                    :id="`${uid}-link-error`"
                                    role="alert"
                                    class="text-aq-danger-strong text-xs"
                                >
                                    {{ linkError }}
                                </p>
                                <div class="flex items-center justify-between gap-2">
                                    <Button
                                        v-if="active('link')"
                                        variant="ghost"
                                        size="sm"
                                        @click="removeLink"
                                    >
                                        <Unlink aria-hidden="true" />
                                        Remove
                                    </Button>
                                    <span v-else />
                                    <Button type="submit" size="sm">Apply link</Button>
                                </div>
                            </form>
                        </PopoverContent>
                    </Popover>
                </div>
            </template>
        </div>

        <div class="post-editor__content relative min-w-0">
            <span
                v-if="!readOnly && text === ''"
                aria-hidden="true"
                :class="
                    cn(
                        'text-surface-400 dark:text-surface-500 pointer-events-none absolute top-5 left-5',
                        'sm:top-8 sm:left-8',
                    )
                "
            >
                {{ placeholder }}
            </span>
            <EditorContent
                :editor="editor"
                class="post-editor__editor min-w-0"
                :class="readOnly && 'post-editor__editor--preview'"
            />
        </div>

        <div
            v-if="!readOnly"
            class="border-aq-shell-line text-surface-500 dark:text-surface-300 flex items-center justify-between gap-3 border-t px-4 py-2 text-xs sm:px-6"
        >
            <span>{{ words }} {{ words === 1 ? 'word' : 'words' }}</span>
            <span>
                {{ words === 0 ? '0 min read' : `${Math.max(1, Math.ceil(words / 200))} min read` }}
            </span>
        </div>
    </div>
</template>
