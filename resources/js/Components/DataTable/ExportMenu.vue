<script setup lang="ts">
import {
    ChevronDown,
    Download,
    FileDown,
    FileSpreadsheet,
    FileText,
    LoaderCircle,
} from '@lucide/vue';
import type { Component } from 'vue';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';

const {
    formats,
    exporting = null,
    disabled = false,
} = defineProps<{
    formats: readonly ExportFormat[];
    exporting?: string | null;
    disabled?: boolean;
}>();

const emit = defineEmits<{ select: [format: ExportFormat] }>();

type ExportFormat = 'csv' | 'xlsx' | 'pdf';

const FORMATS: Record<ExportFormat, { label: string; icon: Component; tone: string }> = {
    csv: { label: 'CSV', icon: FileText, tone: 'text-aq-accent' },
    xlsx: { label: 'Excel (XLSX)', icon: FileSpreadsheet, tone: 'text-aq-success' },
    pdf: { label: 'PDF', icon: FileDown, tone: 'text-aq-danger' },
};
</script>

<template>
    <DropdownMenu>
        <DropdownMenuTrigger as-child>
            <Button variant="outline" size="toolbar" :disabled="disabled || exporting !== null">
                <LoaderCircle
                    v-if="exporting !== null"
                    class="text-surface-500 dark:text-surface-300 size-3.5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <Download
                    v-else
                    class="text-surface-500 dark:text-surface-300 size-3.5"
                    aria-hidden="true"
                />
                {{ exporting === null ? 'Export' : 'Exporting…' }}
                <ChevronDown class="text-surface-400 size-3.5" aria-hidden="true" />
            </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="min-w-48">
            <DropdownMenuItem
                v-for="format in formats"
                :key="format"
                class="gap-2 py-2"
                :disabled="exporting !== null"
                @select="emit('select', format)"
            >
                <component
                    :is="FORMATS[format].icon"
                    :class="['size-4', FORMATS[format].tone]"
                    aria-hidden="true"
                />
                <span>Export {{ FORMATS[format].label }}</span>
            </DropdownMenuItem>
        </DropdownMenuContent>
    </DropdownMenu>
</template>
