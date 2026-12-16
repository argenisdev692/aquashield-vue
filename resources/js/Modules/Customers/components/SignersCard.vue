<script setup lang="ts">
/**
 * The three signer places of a property and, for someone who may change them,
 * the one place to do it. Each change is its own Inertia write, so the server's
 * rules answer each one; a refusal is shown here and the list stays as it was.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { ArrowUpRight, Repeat, UserMinus, UserPlus, Users } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import CustomerPickerDialog from './CustomerPickerDialog.vue';
import {
    placeForPreviousOwner,
    placesLeft,
    ROLE_LABELS,
    signersByRole,
    type CustomerOption,
    type PropertyRole,
    type Signer,
} from '../signers';

const { propertyUuid, signers, canManage, canOpenCustomer } = defineProps<{
    propertyUuid: string;
    signers: readonly Signer[];
    canManage: boolean;
    canOpenCustomer: boolean;
}>();

const places = computed(() => signersByRole(signers));
const owner = computed(() => signers.find((signer) => signer.role === 'owner'));

const pending = shallowRef(false);
const error = shallowRef<string | null>(null);
const picking = shallowRef<PropertyRole | null>(null);
const confirming = shallowRef<{ kind: 'remove' | 'promote'; signer: Signer } | null>(null);
const heading = useTemplateRef<HTMLElement>('heading');

const urlOf = (customerUuid: string): string =>
    `/properties/${propertyUuid}/customers/${customerUuid}`;

/* One write at a time: a second visit would cancel the first. */
const write = (customerUuid: string, role: PropertyRole | null): void => {
    if (pending.value) {
        return;
    }

    pending.value = true;
    error.value = null;

    const options = {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            error.value = message;
        }),
        onSuccess: () => {
            picking.value = null;
            confirming.value = null;
            heading.value?.focus();
        },
        onFinish: () => {
            pending.value = false;
        },
    };

    if (role === null) {
        router.delete(urlOf(customerUuid), options);
    } else {
        router.put(urlOf(customerUuid), { role }, options);
    }
};

const openPicker = (role: PropertyRole): void => {
    error.value = null;
    picking.value = role;
};

const ask = (kind: 'remove' | 'promote', signer: Signer): void => {
    error.value = null;
    confirming.value = { kind, signer };
};

const onPick = (option: CustomerOption): void => {
    if (picking.value !== null) {
        write(String(option.value), picking.value);
    }
};

const confirm = (): void => {
    const target = confirming.value;

    if (target !== null) {
        write(target.signer.customer_uuid, target.kind === 'remove' ? null : 'owner');
    }
};

/** What happens to the current owner, in words, before anyone agrees to it. */
const handOver = (newOwnerUuid: string | null): string => {
    const current = owner.value;

    if (current === undefined) {
        return '';
    }

    const place = placeForPreviousOwner(signers, newOwnerUuid);

    return place === null
        ? ''
        : `${current.full_name} moves to ${ROLE_LABELS[place].toLowerCase()}.`;
};

/* A new person cannot take over a full property: there is nowhere for the owner to go. */
const canReplaceOwner = computed(() => placeForPreviousOwner(signers, null) !== null);

const actionsFor = (signer: Signer): DataTableRowAction[] => {
    if (signer.role === 'owner') {
        return [];
    }

    const other: PropertyRole = signer.role === 'co-owner' ? 'additional-signer' : 'co-owner';
    const free = !signers.some((candidate) => candidate.role === other);

    return [
        { label: 'Make owner', icon: ArrowUpRight, onSelect: () => ask('promote', signer) },
        ...(free
            ? [
                  {
                      label: `Move to ${ROLE_LABELS[other].toLowerCase()}`,
                      icon: Repeat,
                      onSelect: () => write(signer.customer_uuid, other),
                  },
              ]
            : []),
        {
            label: 'Remove',
            icon: UserMinus,
            destructive: true,
            onSelect: () => ask('remove', signer),
        },
    ];
};
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle>
                <span
                    ref="heading"
                    tabindex="-1"
                    class="focus-visible:outline-aq-focus inline-flex items-center gap-2 rounded-sm transition-shadow duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                >
                    <Users class="text-aq-accent size-4" aria-hidden="true" />
                    Signers ({{ signers.length }} of {{ places.length }})
                </span>
            </CardTitle>
            <CardDescription>
                {{ placesLeft(signers.length) }}: one owner, one co-owner and one additional signer.
                A property always keeps an owner.
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
            <FormAlert v-if="!picking && !confirming" :message="error" />
            <ul class="flex flex-col gap-3" :aria-busy="pending || undefined">
                <li
                    v-for="place in places"
                    :key="place.role"
                    class="border-aq-shell-line rounded-xl border p-3"
                >
                    <h3 class="text-surface-600 dark:text-surface-300 text-xs font-semibold">
                        {{ ROLE_LABELS[place.role] }}
                    </h3>
                    <div
                        v-for="signer in place.holders"
                        :key="signer.customer_uuid"
                        class="mt-1 flex flex-wrap items-center justify-between gap-2"
                    >
                        <Link
                            v-if="canOpenCustomer"
                            :href="`/customers/${signer.customer_uuid}`"
                            class="text-aq-accent-text focus-visible:outline-aq-focus min-w-0 font-medium wrap-break-word transition-colors duration-150 hover:underline focus-visible:outline-2 motion-reduce:transition-none"
                        >
                            {{ signer.full_name }}
                        </Link>
                        <span
                            v-else
                            class="text-surface-900 dark:text-surface-0 min-w-0 font-medium wrap-break-word"
                        >
                            {{ signer.full_name }}
                        </span>
                        <template v-if="canManage">
                            <Button
                                v-if="place.role === 'owner'"
                                variant="outline"
                                size="sm"
                                :disabled="pending || !canReplaceOwner"
                                @click="openPicker('owner')"
                            >
                                Change owner
                            </Button>
                            <DataTableRowActions
                                v-else
                                :label="`Actions for ${signer.full_name}`"
                                :actions="actionsFor(signer)"
                            />
                        </template>
                    </div>
                    <div
                        v-if="place.holders.length === 0"
                        class="mt-1 flex flex-wrap items-center justify-between gap-2"
                    >
                        <span class="text-surface-600 dark:text-surface-300 text-sm">Empty</span>
                        <Button
                            v-if="canManage"
                            variant="outline"
                            size="sm"
                            :disabled="pending"
                            @click="openPicker(place.role)"
                        >
                            <UserPlus class="size-4" aria-hidden="true" />
                            Add {{ ROLE_LABELS[place.role].toLowerCase() }}
                        </Button>
                    </div>
                    <p
                        v-else-if="place.role === 'owner' && canManage && !canReplaceOwner"
                        class="text-surface-600 dark:text-surface-300 mt-1 text-xs"
                    >
                        To bring in a new owner, remove a signer first.
                    </p>
                </li>
            </ul>
        </CardContent>
    </Card>

    <CustomerPickerDialog
        v-if="picking"
        :title="
            picking === 'owner' && owner
                ? 'Change owner'
                : `Add ${ROLE_LABELS[picking].toLowerCase()}`
        "
        :description="picking === 'owner' ? handOver(null) || undefined : undefined"
        submit-label="Save"
        :excluded="signers.map((signer) => signer.customer_uuid)"
        :processing="pending"
        :failure="error"
        @pick="onPick"
        @close="picking = null"
    />

    <CrudDialog
        :open="confirming !== null"
        :title="confirming?.kind === 'promote' ? 'Make owner?' : 'Remove signer?'"
        :description="
            confirming?.kind === 'promote'
                ? handOver(confirming.signer.customer_uuid) || undefined
                : 'They stay on file as a customer.'
        "
        :confirm-label="confirming?.kind === 'promote' ? 'Make owner' : 'Remove'"
        :confirm-variant="confirming?.kind === 'promote' ? 'default' : 'destructive'"
        :loading="pending"
        :error="error"
        @update:open="(open) => !open && (confirming = null)"
        @confirm="confirm"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ confirming?.signer.full_name }}
        </p>
    </CrudDialog>
</template>
