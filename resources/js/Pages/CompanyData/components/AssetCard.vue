<script setup lang="ts">
/** One brand asset: preview, upload, and for the signature a drawing pad. */
import { computed, shallowRef, watch } from 'vue';
import { ImageOff, PenLine, Trash2 } from '@lucide/vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import SignatureField from '@/Components/Forms/SignatureField.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import {
    signatureDataUrlToFile,
    type CompanyAssetKind,
} from '@/Modules/CompanyData/composables/useCompanyAssets';

const { kind, label, description, url, previewClass, canUpdate, pending, disabled, upload } =
    defineProps<{
        kind: CompanyAssetKind;
        label: string;
        description: string;
        url: string | null;
        /** Backdrop the asset is meant to be judged on. */
        previewClass: string;
        canUpdate: boolean;
        pending: CompanyAssetKind | null;
        disabled: boolean;
        upload: (kind: CompanyAssetKind, file: File) => Promise<boolean>;
    }>();

const emit = defineEmits<{ remove: [] }>();

const files = shallowRef<File[]>([]);
const notice = shallowRef<string | null>(null);
const drawing = shallowRef(false);
const draft = shallowRef<string | null>(null);
const previewFailed = shallowRef(false);

const busy = computed(() => pending !== null || disabled);
const uploading = computed(() => pending === kind);

// A signed URL expires; a dead image falls back instead of showing as broken.
watch(
    () => url,
    () => {
        previewFailed.value = false;
    },
);

const send = async (file: File): Promise<boolean> => {
    const succeeded = await upload(kind, file);

    if (succeeded) {
        notice.value = `${label} updated.`;
    }

    return succeeded;
};

const uploadSelected = async (): Promise<void> => {
    const file = files.value[0];

    if (file !== undefined && (await send(file))) {
        files.value = [];
    }
};

const closePad = (): void => {
    draft.value = null;
    drawing.value = false;
};

const saveSignature = async (): Promise<void> => {
    if (draft.value !== null && (await send(signatureDataUrlToFile(draft.value)))) {
        closePad();
    }
};
</script>

<template>
    <div
        class="border-aq-shell-line bg-surface-50/40 dark:bg-surface-950/20 flex flex-col gap-3 rounded-xl border p-4"
    >
        <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
                <h3
                    class="font-heading text-surface-800 dark:text-surface-100 text-sm font-semibold"
                >
                    {{ label }}
                </h3>
                <p class="text-surface-600 dark:text-surface-300 mt-0.5 text-xs">
                    {{ description }}
                </p>
            </div>
            <Tag :variant="url !== null ? 'success' : 'outline'">
                {{ url !== null ? 'Uploaded' : 'Missing' }}
            </Tag>
        </div>

        <div
            class="border-aq-shell-line grid h-28 place-items-center overflow-hidden rounded-lg border"
            :class="previewClass"
        >
            <img
                v-if="url !== null && !previewFailed"
                :src="url"
                :alt="`${label} preview`"
                class="max-h-24 max-w-full object-contain p-3"
                @error="previewFailed = true"
            />
            <span
                v-else
                class="text-surface-500 dark:text-surface-300 flex flex-col items-center gap-1.5 text-xs"
            >
                <ImageOff class="size-5" aria-hidden="true" />
                {{ url !== null ? 'Preview unavailable' : 'No file uploaded' }}
            </span>
        </div>

        <template v-if="canUpdate && kind === 'signature'">
            <Button
                v-if="!drawing"
                variant="outline"
                size="sm"
                class="self-start"
                :disabled="busy"
                @click="drawing = true"
            >
                <PenLine class="size-3.5" aria-hidden="true" />
                Draw signature
            </Button>
            <div v-else class="flex flex-col gap-2">
                <SignatureField
                    v-model="draft"
                    label="Draw the signature"
                    name="signature-draft"
                    hint="Draw with a mouse, finger or stylus. Saving replaces the current signature."
                    :disabled="busy"
                />
                <div class="flex flex-wrap items-center gap-2">
                    <AppButton
                        :loading="uploading"
                        :disabled="draft === null || busy"
                        @click="saveSignature"
                    >
                        Save signature
                    </AppButton>
                    <Button variant="ghost" size="sm" :disabled="busy" @click="closePad">
                        Cancel
                    </Button>
                </div>
            </div>
        </template>

        <template v-if="canUpdate && !drawing">
            <FileDropzone
                v-model:files="files"
                :label="`Replace ${label.toLowerCase()}`"
                :name="kind"
                accept="image/png,image/jpeg,image/webp"
                :max-size-mb-by-type="{ image: 10 }"
                hint="PNG, JPEG or WebP. 16–4096 px per side."
                :disabled="busy"
                @reject="files = []"
            />
            <div class="flex flex-wrap items-center gap-2">
                <AppButton
                    :loading="uploading"
                    :disabled="files.length === 0 || busy"
                    @click="uploadSelected"
                >
                    Upload
                </AppButton>
                <Button
                    v-if="url !== null"
                    variant="destructive"
                    size="sm"
                    :disabled="busy"
                    @click="emit('remove')"
                >
                    <Trash2 class="size-3.5" aria-hidden="true" />
                    Remove
                </Button>
            </div>
        </template>

        <p class="sr-only" role="status">{{ notice }}</p>
        <p v-if="notice !== null" class="text-aq-success text-xs" aria-hidden="true">
            {{ notice }}
        </p>
    </div>
</template>
